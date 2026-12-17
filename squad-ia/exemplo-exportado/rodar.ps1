# Executa um workflow do Squad IA com um único comando (Windows/PowerShell).
# Uso: .\rodar.ps1 <workflow> ["briefing opcional"]
param(
  [Parameter(Mandatory = $true)][string]$Workflow,
  [string]$Briefing = ""
)
Set-Location $PSScriptRoot
if (-not (Test-Path "workflows/$Workflow.md")) { Write-Error "Workflow $Workflow nao encontrado em workflows/"; exit 1 }
claude -p "/rodar-workflow $Workflow $Briefing" --permission-mode acceptEdits --allowedTools "Read" "Write" "Edit" "Glob" "Grep" "Task" "Agent" "Bash(mkdir:*)" "Bash(date:*)" "Bash(ls:*)"
