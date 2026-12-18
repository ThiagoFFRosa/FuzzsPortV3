# Desenvolvimento do FuzzsPortV3

Use este repositório para o FUZZS OS V3. Preserve o comportamento de visitante, o visual da estação e o funcionamento com o conteúdo padrão quando a API estiver indisponível.

## Verificação

- Execute `npm run build`, `npm test` e `npm run test:api`.
- Execute `npm run test:e2e` após o build. O teste administrativo usa um servidor e dados temporários, com contextos de navegador independentes.
- Revise o diff e confirme a referência remota após um push solicitado. Deploy e alterações de infraestrutura são operações independentes.

## Conteúdo e dados privados

- Guarde credenciais do servidor em configuração privada. O exemplo versionado contém apenas nomes de variáveis e valores públicos.
- Mantenha o SQLite, os uploads e os backups fora da distribuição e do Git. O editor trabalha com o rascunho e só uma publicação confirmada altera o conteúdo público.
- Valide permissões e dados no backend. Renderize documentos como componentes e texto. A lista de tipos de arquivo e os destinos de ações publicados são explícitos.
