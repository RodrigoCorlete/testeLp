# mendix-docs

Extrai o modelo de um app Mendix pelo **Mendix Platform SDK** e gera documentação técnica em Markdown, com diagramas Mermaid:

- **Domain model** de cada módulo: diagrama de classes, atributos, associações, validações e regras de acesso
- **Microflows e nanoflows**: parâmetros, retorno, papéis permitidos e fluxograma
- **Páginas**: título, layout, URL e papéis permitidos
- **Segurança**: nível de segurança e papéis de usuário
- **Enumerações, constantes, eventos agendados e serviços REST**

Por padrão, os módulos do Marketplace ficam de fora.

## Pré-requisitos

- Node.js 18 ou superior
- Acesso de desenvolvedor ao app (por exemplo, SCRUM Master ou Developer)
- Um **Personal Access Token** do Mendix: no Portal, clique no seu avatar, vá em **Personal Access Tokens** → **New Token** e marque os escopos:
  - `mx:modelrepository:repo:read`
  - `mx:modelrepository:repo:write` (a SDK cria uma *working copy* temporária, mas não faz commit)
- O **App ID**: no Portal, abra o app e vá em **Settings → General → App ID**

## Uso (Windows, PowerShell)

```powershell
cd mendix-docs
npm install
$env:MENDIX_TOKEN = "seu-token-aqui"
npm run docs -- --app <APP_ID>
```

## Uso (macOS/Linux)

```bash
cd mendix-docs
npm install
MENDIX_TOKEN=seu-token-aqui npm run docs -- --app <APP_ID>
```

O resultado fica em `mendix-docs/output/`. Comece pelo `README.md` dessa pasta.

### Opções

| Opção | Padrão | Descrição |
|---|---|---|
| `--app <id>` | `MENDIX_APP_ID` | ID do app |
| `--branch <nome>` | `main` | Branch do repositório Git |
| `--out <pasta>` | `output` | Pasta de saída |
| `--all-modules` | — | Inclui também os módulos do Marketplace |
| `--json` | — | Grava o modelo bruto (`model.json`) de cada módulo, útil para análise pelo Claude |

## Segurança

- Nunca faça commit do token. A pasta `output/` e o arquivo `.env` estão no `.gitignore`.
- Antes de compartilhar a documentação gerada, verifique se ela contém dados sensíveis, como valores de constantes e URLs internas.
