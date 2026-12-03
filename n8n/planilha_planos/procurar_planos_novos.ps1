# Procura PDFs de plano que o PCP salvou na pasta dos planos (qualquer subpasta, qualquer nome)
# e que ainda nao estao no registro. Responde ao n8n uma lista JSON de caminhos.
# Conta a data em que o arquivo CHEGOU na pasta (criado ou alterado, o que for mais novo):
# um PDF copiado de outro lugar guarda a data antiga de alteracao, mas ganha data de criacao nova.
# .zip (o "Baixar tudo" do Outlook novo salva assim): e aberto numa pasta do lado de ca
# (pasta_zips da configuracao), sem mexer na pasta do PCP, e os PDFs de dentro entram na lista.
param([Parameter(Mandatory)] [string] $Config)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$cfg = Get-Content -LiteralPath $Config -Raw -Encoding UTF8 | ConvertFrom-Json
$pasta    = $cfg.pasta_planos -replace '/', '\'
$registro = $cfg.registro -replace '/', '\'
$zips     = $cfg.pasta_zips -replace '/', '\'
$desde    = [datetime]::ParseExact($cfg.desde, 'yyyy-MM-dd HH:mm', $null)
$limite   = (Get-Date).AddSeconds(-20)   # arquivo alterado agora: pode estar sendo copiado

$feitos = @{}
if (Test-Path -LiteralPath $registro) {
    foreach ($l in [IO.File]::ReadAllLines($registro)) {
        $partes = $l -split ';'
        if ($partes.Count -ge 2) { $feitos[$partes[1].ToUpper()] = $true }
    }
}

function Chegou($f) { if ($f.CreationTime -gt $f.LastWriteTime) { $f.CreationTime } else { $f.LastWriteTime } }
function Barra($p) { $p -replace '\\', '/' }

$arquivos = Get-ChildItem -LiteralPath $pasta -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Extension -in '.pdf', '.zip' -and (Chegou $_) -ge $desde -and $_.LastWriteTime -lt $limite }

$pdfs = @()
foreach ($a in $arquivos) {
    if ($a.Extension -ieq '.pdf') { $pdfs += $a; continue }
    # .zip: abre uma vez so (a pasta com o nome dele marca que ja foi aberto)
    $rel = $a.FullName.Substring($pasta.Length).TrimStart('\') -replace '[\\/:*?"<>|]', '_'
    $destino = Join-Path $zips $rel
    if (-not (Test-Path -LiteralPath $destino)) {
        try {
            New-Item -ItemType Directory -Force -Path $destino | Out-Null
            Expand-Archive -LiteralPath $a.FullName -DestinationPath $destino -Force
        } catch {
            # .zip com defeito ou ainda sendo gravado: apaga a pasta e tenta na proxima rodada
            Remove-Item -LiteralPath $destino -Recurse -Force -ErrorAction SilentlyContinue
            continue
        }
    }
    $pdfs += Get-ChildItem -LiteralPath $destino -Recurse -File -Filter '*.pdf'
}

$novos = $pdfs |
    Where-Object { -not $feitos[(Barra $_.FullName).ToUpper()] } |
    Sort-Object FullName |
    Select-Object -First 40

ConvertTo-Json -Compress @($novos | ForEach-Object { @{ caminho = (Barra $_.FullName) } })
