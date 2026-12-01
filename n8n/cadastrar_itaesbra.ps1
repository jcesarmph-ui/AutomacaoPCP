# Cadastra na aba "Bobina Filha" da planilha Itaesbra os itens de n8n\novos.json
# (gerado pelo n8n) e grava o resultado em n8n\resultado.json.
# Usa o proprio Excel (formulas e formatacao continuam iguais).
$ErrorActionPreference = 'Stop'
$pasta   = Split-Path $PSScriptRoot -Parent
$planilha = Get-ChildItem $pasta -Filter '*ITAESBRA.xls' | Select-Object -First 1
$novos   = Get-Content (Join-Path $PSScriptRoot 'novos.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($novos -isnot [array]) { $novos = @($novos) }

$excel = New-Object -ComObject Excel.Application
$excel.DisplayAlerts = $false
$resultado = @()
try {
    $livro = $excel.Workbooks.Open($planilha.FullName)
    $aba = $livro.Worksheets | Where-Object { $_.Name -like '*Bobina Filha*' } | Select-Object -First 1
    $ultima = $aba.Cells.Item($aba.Rows.Count, 1).End(-4162).Row   # -4162 = xlUp

    # Codigos que ja existem e maior N.No. 30-xxx
    $existentes = @{}
    $maior = 0
    for ($r = 2; $r -le $ultima; $r++) {
        $existentes[([string]$aba.Cells.Item($r, 1).Text).Trim().ToUpper()] = $true
        $nno = [string]$aba.Cells.Item($r, 2).Text
        if ($nno -match '^30-(\d+)$' -and [int]$Matches[1] -gt $maior) { $maior = [int]$Matches[1] }
    }

    foreach ($i in $novos) {
        if ($i.problema) {
            $resultado += [pscustomobject]@{ codigo = $i.codigo; situacao = "NAO CADASTRADO: $($i.problema)"; nno = ''; linha = '' }
            continue
        }
        if ($existentes[$i.codigo.ToUpper()]) {
            $resultado += [pscustomobject]@{ codigo = $i.codigo; situacao = 'JA EXISTIA (nao mexido)'; nno = ''; linha = '' }
            continue
        }
        $r = $ultima + 1
        $aba.Rows.Item($ultima).Copy($aba.Rows.Item($r)) | Out-Null   # copia formulas e formato
        $maior++
        $nno = '30-' + $maior.ToString('000')
        $aba.Cells.Item($r, 1).Value2  = $i.codigo
        $aba.Cells.Item($r, 2).Value2  = $nno
        $aba.Cells.Item($r, 3).Value2  = [double]$i.espessura
        $aba.Cells.Item($r, 4).Value2  = [double]$i.esp_tol_sup
        $aba.Cells.Item($r, 5).Value2  = [double]$i.esp_tol_inf
        $aba.Cells.Item($r, 8).Value2  = [double]$i.largura
        $aba.Cells.Item($r, 9).Value2  = [double]$i.larg_tol_sup
        $aba.Cells.Item($r, 10).Value2 = [double]$i.larg_tol_inf
        $aba.Cells.Item($r, 13).Formula = "=IF(N$r=""-"",""Bobina"",""Chapa"")"
        if ($null -ne $i.comprimento) {
            $aba.Cells.Item($r, 14).Value2 = [double]$i.comprimento
            $aba.Cells.Item($r, 15).Value2 = [double]$i.comp_tol_sup
            $aba.Cells.Item($r, 16).Value2 = [double]$i.comp_tol_inf
        } else {
            foreach ($c in 14, 15, 16) { $aba.Cells.Item($r, $c).Value2 = '-' }
        }
        $aba.Cells.Item($r, 19).Value2 = ''              # N.No. da bobina-mae: ainda a conferir
        $aba.Cells.Item($r, 20).Value2 = $i.material
        $aba.Cells.Item($r, 27).Value2 = $i.descricao
        $aba.Cells.Item($r, 28).Value2 = [double]$maior
        $existentes[$i.codigo.ToUpper()] = $true
        $ultima = $r
        $resultado += [pscustomobject]@{
            codigo = $i.codigo; situacao = 'CADASTRADO'; nno = $nno; linha = $r
            descricao = $i.descricao; material = $i.material; tipo = $aba.Cells.Item($r, 13).Text
            arquivo = $i.arquivo; bobina_mae = $i.bobina_mae
        }
    }
    $livro.Save()
    $livro.Close($false)
} finally {
    $excel.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($excel)
}
$json = ConvertTo-Json @($resultado) -Depth 3
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'resultado.json'), $json, (New-Object Text.UTF8Encoding $false))
$json
