' Liga o n8n sem abrir janela (usado na inicialização do Windows).
' Uma cópia deste arquivo fica na pasta "Inicializar" do Windows (shell:startup).
' O registro do que o n8n escreve fica em C:\Users\rodrigo.lima\ferramentas\n8n.log
Set shell = CreateObject("WScript.Shell")
sh = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\Git\bin\sh.exe"
script = "/c/Users/rodrigo.lima/Projetos/FICHA DE CADASTRO AUTOMATICA/n8n/ligar_n8n.sh"
logfile = "/c/Users/rodrigo.lima/ferramentas/n8n.log"
' 0 = janela escondida; False = não espera terminar
shell.Run """" & sh & """ -c ""sh '" & script & "' > '" & logfile & "' 2>&1""", 0, False
