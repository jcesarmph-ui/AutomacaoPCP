# Tira uma "foto" (PNG) de um trecho de uma aba da planilha, sem mostrar o Excel na tela.
# Uso: powershell -File foto_aba.ps1 -Planilha x.xlsx -Aba "12 - Dezembro 2026" -Faixa "A1:N4" -Saida foto.png
param([string]$Planilha, [string]$Aba, [string]$Faixa, [string]$Saida)
$ErrorActionPreference = 'Stop'
$excel = New-Object -ComObject Excel.Application
$excel.DisplayAlerts = $false
try {
    $livro = $excel.Workbooks.Open((Resolve-Path -LiteralPath $Planilha).Path, 0, $true)   # so leitura
    $ws = $livro.Worksheets.Item($Aba)
    $ws.Activate()
    $r = $ws.Range($Faixa)
    $r.CopyPicture(1, 2) | Out-Null          # como na tela, em imagem
    $graf = $ws.ChartObjects().Add(0, 0, $r.Width + 4, $r.Height + 4)
    $graf.Activate(); $graf.Chart.Paste() | Out-Null
    $graf.Chart.Export([IO.Path]::GetFullPath($Saida)) | Out-Null
    $graf.Delete()
    $livro.Close($false)
} finally { $excel.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($excel) }
