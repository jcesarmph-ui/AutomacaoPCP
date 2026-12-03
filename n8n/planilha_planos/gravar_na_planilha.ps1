# Grava na planilha "Planos Cliente.xlsx" os planos lidos pelo n8n (arquivo -Fila, JSON)
# e anota cada PDF no registro (para nao lancar duas vezes).
# Usa o proprio Excel: formulas, formatacao e o quadro de resumo das abas continuam iguais.
# Se a planilha estiver aberta por alguem, NAO grava nada e responde "ocupada":
# o n8n tenta de novo na proxima rodada (os PDFs continuam fora do registro).
param(
    [Parameter(Mandatory)] [string] $Config,
    [Parameter(Mandatory)] [string] $Fila
)
$ErrorActionPreference = 'Stop'
# (valores vindos do JSON vao para o Excel sempre como [string] ou [double]: sem isso o Excel recusa)
$cfg   = Get-Content -LiteralPath $Config -Raw -Encoding UTF8 | ConvertFrom-Json
# (no PowerShell 5.1 o ConvertFrom-Json entrega a lista inteira como UM objeto: o ForEach separa)
$planos = @(Get-Content -LiteralPath $Fila -Raw -Encoding UTF8 | ConvertFrom-Json | ForEach-Object { $_ })
$planilha = $cfg.planilha -replace '/', '\'
$registro = $cfg.registro -replace '/', '\'

function Responder($obj) {
    # Saida em JSON numa linha so (o n8n le o "stdout")
    [Console]::OutputEncoding = [Text.Encoding]::UTF8
    ConvertTo-Json $obj -Depth 4 -Compress
    exit 0
}

# 1) Planilha aberta por alguem? (abrir o arquivo sem dividir falha se o Excel de alguem estiver com ele)
try {
    $teste = [IO.File]::Open($planilha, 'Open', 'ReadWrite', 'None'); $teste.Close()
} catch {
    Responder @{ situacao = 'ocupada'; mensagem = 'Planilha aberta por alguem: tento de novo na proxima rodada.' }
}

$cedilha = [char]0x00E7
$MESES = @('Janeiro','Fevereiro',"Mar${cedilha}o",'Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro')
$AMARELO = 65535      # amarelo do Excel
$SEM_COR = -4142      # xlNone
$ULTIMA_COL_DADOS = 22   # A..V (de W em diante fica o quadro de resumo)

function Nome-DaAba([datetime]$d) { '{0:00} - {1} {2}' -f $d.Month, $MESES[$d.Month - 1], $d.Year }

function Ultima-Linha($aba) {
    # ultima linha com bobina (coluna B); a coluna A tem datas soltas mais abaixo
    $aba.Cells.Item($aba.Rows.Count, 2).End(-4162).Row     # -4162 = xlUp
}

function Achar-OuCriarAba($livro, [datetime]$d) {
    $nome = Nome-DaAba $d
    foreach ($a in $livro.Worksheets) { if ($a.Name -eq $nome) { return $a } }
    # Mes novo: copia a ultima aba de mes ("08 - Agosto 2026") e limpa os planos dela
    $modelo = $null; $dataModelo = [datetime]::MinValue
    foreach ($a in $livro.Worksheets) {
        if ($a.Visible -ne -1) { continue }      # -1 = visivel
        if ($a.Name -match '^(\d{2}) - .+ (\d{4})$') {
            $dm = [datetime]::new([int]$Matches[2], [int]$Matches[1], 1)
            if ($dm -gt $dataModelo) { $dataModelo = $dm; $modelo = $a }
        }
    }
    if (-not $modelo) { throw 'Nenhuma aba de mes ("08 - Agosto 2026") para usar de modelo.' }
    $modelo.Copy([Type]::Missing, $modelo)          # copia logo depois do modelo
    $nova = $livro.Worksheets.Item($modelo.Index + 1)
    $nova.Name = $nome
    $ultima = [Math]::Max((Ultima-Linha $nova), $nova.UsedRange.Rows.Count)
    $faixa = $nova.Range($nova.Cells.Item(2, 1), $nova.Cells.Item($ultima, $ULTIMA_COL_DADOS))
    $faixa.ClearContents() | Out-Null
    $faixa.ClearComments() | Out-Null
    $faixa.Interior.ColorIndex = $SEM_COR
    $nova.Cells.Item(1, 23).Value2 = [string]('Prazo de entrega em ' + $MESES[$d.Month - 1])   # W1
    # Total do quadro de resumo: nas abas antigas conta linhas vazias (B239:B251) e da #DIV/0!.
    # Na aba nova passa a contar todos os planos do mes (pedido do usuario em 2026-12-03).
    for ($lr = 2; $lr -le 60; $lr++) {
        if ((Texto $nova.Cells.Item($lr, 23).Text) -eq 'Total') {
            $nova.Cells.Item($lr, 26).Formula = '=COUNTA(B2:B1000)'   # Z: quantidade de planos
            $nova.Cells.Item($lr, 28).Formula = '=SUM(G2:G1000)'      # AB: kg
            break
        }
    }
    return $nova
}

function Texto($v) { if ($null -eq $v) { '' } else { ([string]$v).Trim() } }

function Ja-Esta($aba, $p) {
    # Mesmo plano ja lancado (a mao ou pelo fluxo): mesma data do plano, bobina, lote e pelo menos
    # um item em comum (o PCP as vezes acrescenta item a mao; ja os planos "- 1" e "- 2" da
    # mesma bobina e lote tem itens diferentes e sao linhas separadas)
    $ultima = Ultima-Linha $aba
    $itens = @($p.itens | ForEach-Object { ([string]$_).ToUpper() })
    $dataPlano = [datetime]::ParseExact($p.data_plano, 'yyyy-MM-dd', $null).ToOADate()
    for ($r = 2; $r -le $ultima; $r++) {
        if ((Texto $aba.Cells.Item($r, 2).Text) -ne $p.bobina) { continue }
        $a = $aba.Cells.Item($r, 1).Value2
        if (-not ($a -is [double]) -or [Math]::Floor($a) -ne $dataPlano) { continue }
        if ((Texto $aba.Cells.Item($r, 3).Text) -ne (Texto $p.lote)) { continue }
        $lidos = @()
        for ($c = 10; $c -le $ULTIMA_COL_DADOS; $c++) {
            $t = Texto $aba.Cells.Item($r, $c).Text
            if ($t) { $lidos += $t.ToUpper() }
        }
        if ($itens.Count -eq 0 -and $lidos.Count -eq 0) { return $r }
        foreach ($i in $itens) { if ($lidos -contains $i) { return $r } }
    }
    return 0
}

function Marcar($cel, [string[]]$avisos) {
    $cel.Interior.Color = $AMARELO
    if ($cel.Comment) { $cel.Comment.Delete() }
    $cel.AddComment('Leitor de planos: ' + ($avisos -join '; ')) | Out-Null
}

$resultado = @()
$novasLinhas = @()
$excel = New-Object -ComObject Excel.Application
# Numero do processo deste Excel: no fim ele e fechado a forca se ficar preso
# (um Excel preso deixaria a planilha travada para todo mundo)
Add-Type -Namespace W -Name Jan -MemberDefinition '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);'
$excelPid = 0; [void][W.Jan]::GetWindowThreadProcessId([IntPtr]$excel.Hwnd, [ref]$excelPid)
$excel.DisplayAlerts = $false
$excel.Visible = $false
try {
    $livro = $excel.Workbooks.Open($planilha, 0, $false)   # sem atualizar links, para gravar
    if ($livro.ReadOnly) {
        $livro.Close($false)
        Responder @{ situacao = 'ocupada'; mensagem = 'Planilha abriu so para leitura: tento de novo na proxima rodada.' }
    }
    foreach ($p in $planos) {
        # Modo demonstracao (so na configuracao de demonstracao): o plano antigo conta como
        # recebido hoje, e o prazo anda os mesmos dias, para tudo cair na aba do mes atual
        if ($cfg.demonstracao -and $p.data_plano) {
            $hoje = (Get-Date).Date
            $dias = ($hoje - [datetime]::ParseExact($p.data_plano, 'yyyy-MM-dd', $null)).Days
            $p.data_plano = $hoje.ToString('yyyy-MM-dd')
            if ($p.prazo) { $p.prazo = [datetime]::ParseExact($p.prazo, 'yyyy-MM-dd', $null).AddDays($dias).ToString('yyyy-MM-dd') }
        }
        if (-not $p.data_plano -or (-not $p.bobina -and @($p.itens).Count -eq 0)) {
            $resultado += [pscustomobject]@{ arquivo = $p.arquivo; situacao = 'IGNORADO (nao parece plano de corte)'; aba = ''; linha = '' }
            continue
        }
        $data = [datetime]::ParseExact($p.data_plano, 'yyyy-MM-dd', $null)
        $aba = Achar-OuCriarAba $livro $data
        $existe = Ja-Esta $aba $p
        if ($existe) {
            $resultado += [pscustomobject]@{ arquivo = $p.arquivo; situacao = 'JA ESTAVA NA PLANILHA'; aba = $aba.Name; linha = $existe }
            continue
        }
        $r = (Ultima-Linha $aba) + 1
        $c = $aba.Cells
        $c.Item($r, 1).Value2 = $data.ToOADate();  $c.Item($r, 1).NumberFormat = 'd-mmm'
        $c.Item($r, 2).Value2 = [string]$p.bobina
        $lote = Texto $p.lote
        if ($lote -match '^\d{1,15}$') { $c.Item($r, 3).Value2 = [double]$lote } else { $c.Item($r, 3).NumberFormat = '@'; $c.Item($r, 3).Value2 = [string]$lote }
        if ($p.prazo) {
            $c.Item($r, 4).Value2 = [datetime]::ParseExact($p.prazo, 'yyyy-MM-dd', $null).ToOADate()
            $c.Item($r, 4).NumberFormat = 'd-mmm'
        }
        $c.Item($r, 5).Value2 = [string]$p.tipo_corte
        $c.Item($r, 6).Formula = "=NETWORKDAYS.INTL(A$r,D$r,1)-1"
        if ($null -ne $p.peso) { $c.Item($r, 7).Value2 = [double]$p.peso }
        $col = 10
        foreach ($i in @($p.itens)) { if ($col -le $ULTIMA_COL_DADOS) { $c.Item($r, $col).Value2 = [string]$i; $col++ } }

        # Amarelo = o PCP precisa conferir
        $avisosTipo = @($p.tipo_corte_conferir)
        if ($avisosTipo.Count -gt 0 -or -not $p.tipo_corte) {
            if ($avisosTipo.Count -eq 0) { $avisosTipo = @('tipo do corte nao identificado') }
            Marcar $c.Item($r, 5) $avisosTipo
        }
        if (@($p.problemas).Count -gt 0) { Marcar $c.Item($r, 2) @($p.problemas) }
        if (@($p.prazo_conferir).Count -gt 0) { Marcar $c.Item($r, 4) @($p.prazo_conferir) }

        $sit = if ($avisosTipo.Count -gt 0 -or @($p.problemas).Count -gt 0 -or @($p.prazo_conferir).Count -gt 0) { 'LANCADO - CONFERIR AMARELO' } else { 'LANCADO' }
        $resultado += [pscustomobject]@{ arquivo = $p.arquivo; situacao = $sit; aba = $aba.Name; linha = $r }
    }
    $livro.Save()
    $livro.Close($false)
} finally {
    $excel.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($excel)
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
    if ($excelPid) { Start-Sleep -Milliseconds 500; Stop-Process -Id $excelPid -Force -ErrorAction SilentlyContinue }
}

# 2) Registro: so depois de salvar a planilha
$novo = -not (Test-Path -LiteralPath $registro)
$linhas = @()
if ($novo) { $linhas += 'quando;arquivo;situacao;aba;linha' }
$agora = Get-Date -Format 'dd/MM/yyyy HH:mm:ss'
foreach ($x in $resultado) { $linhas += "$agora;$($x.arquivo);$($x.situacao);$($x.aba);$($x.linha)" }
$utf8bom = New-Object Text.UTF8Encoding $true
[IO.File]::AppendAllLines($registro, [string[]]$linhas, $utf8bom)

Responder @{ situacao = 'gravado'; planos = @($resultado) }
