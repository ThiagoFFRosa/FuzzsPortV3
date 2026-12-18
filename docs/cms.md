# Administração do FUZZS OS

## Instalação local

Use Node.js 22.15 ou mais recente com SQLite integrado. Execute `npm ci` e copie `.env.example` para `.env.server` antes de configurar o servidor.

Gere o hash com `npm run admin:hash`, passando a senha por `FUZZS_NEW_ADMIN_PASSWORD` em um ambiente privado ou por `-- --input-file=<arquivo-privado>`. Copie a linha gerada para `.env.server`. O comando aceita `-- --development` para uma credencial temporária de desenvolvimento. Preserve a senha e o hash fora do Git.

Execute `npm run dev:api` e `npm run dev` em terminais separados. Por padrão a API usa `127.0.0.1:8787` e o Vite abre em `http://localhost:5173`. Configure `FUZZS_ORIGIN` para o endereço exato que você usa no navegador. Se alterar a porta da API, configure `FUZZS_API_PROXY` no processo do Vite.

## Painel administrativo

1. Abra **Iniciar → Encerrar sessão** e confirme.
2. Digite a credencial na tela de login e entre. O painel abre na estação autenticada.
3. Edite o conteúdo na aba correspondente. Clique em **Salvar rascunho** para persistir as mudanças.
4. Abra **Prévia visitante** para verificar o rascunho com as mesmas regras de visibilidade aplicadas ao público. **Sair da prévia** volta à sessão administrativa.
5. Clique em **Publicar** e confirme. Uma leitura pública seguinte passa a receber a nova versão.

Em **Aplicativos**, configure os nomes nos dois idiomas, a descrição, a disponibilidade, os atalhos e o ícone. Em **Área de Trabalho**, ajuste as posições da grade adaptável. No desktop administrativo, arraste um ícone sobre outro para reorganizar o rascunho.

Em **Arquivos**, envie documentos e mídias, crie pastas e use as propriedades para renomear, mover e definir visibilidade. Marque **Incluir na próxima publicação** nas pastas e nos arquivos que devem ficar públicos. Marque **Exibir no desktop** para criar o atalho. A reprodução começa pelo controle de reprodução do Media Player.

Em **Projetos** e **Sobre Mim**, use blocos e os destinos oferecidos pelo editor. Textos formatados aceitam negrito com `**texto**` e código inline entre crases. O visualizador de Markdown exibe o conteúdo textual, incluindo a sintaxe. Em **Aparência**, selecione uma imagem enviada para cadastrar um wallpaper; o wallpaper original continua disponível.

## Backup e recuperação

O JSON exportado pelo painel contém o conteúdo e as referências dos arquivos. Use a importação para substituir o rascunho no mesmo ambiente de mídia. O histórico permite carregar uma versão anterior no rascunho e publicar o resultado. A remoção de um arquivo atual preserva o binário que possa ser usado por backups ou publicações anteriores.

Para criar uma cópia completa em uma pasta privada nova:

~~~sh
npm run admin:backup -- <pasta-nova-de-backup>
~~~

Para restaurar em outro diretório vazio:

~~~sh
npm run admin:restore -- <pasta-de-backup> <pasta-nova-de-dados>
~~~

A restauração inclui SQLite e mídias. Depois de validá-la, aponte `FUZZS_DATA_DIR` para o diretório restaurado e reinicie a API. Configure as credenciais separadamente. Mantenha cópias privadas com acesso restrito.

## Servidor e publicação

O servidor mantém rascunhos e histórico no SQLite e serve os binários a partir de um diretório privado. Em produção, execute o build e use `npm start` atrás de HTTPS no domínio configurado em `FUZZS_ORIGIN`. Use um volume persistente para `FUZZS_DATA_DIR` e mantenha o servidor Node atrás do proxy. Gere um novo hash de produção com uma senha de pelo menos 20 caracteres. O processo de produção rejeita hashes de desenvolvimento.

A sessão expira no servidor e é revogada ao sair. Os cookies administrativos usam `HttpOnly`, `SameSite=Strict` e, em produção, `Secure`. As mutações administrativas validam origem e token CSRF. O servidor limita as tentativas por endereço IP e também aplica um limite global. Em instalações atrás de proxy, o IP do proxy conta como uma origem compartilhada. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

Use o endpoint público `GET /api/content` para leituras do snapshot publicado. A API devolve um ETag que permite revalidação. Os arquivos públicos usam identificadores internos e aceitam requisições HTTP Range. O armazenamento SQLite usa o módulo nativo do Node. [Documentação do Node.js](https://nodejs.org/download/release/v22.17.0/docs/api/sqlite.html)

MP4, WebM, MP3, WAV, OGG, PNG, JPEG, WebP, GIF, TXT, Markdown e PDF usam a lista de formatos permitidos. O servidor verifica extensão, MIME compatível e assinatura ou texto UTF-8, conforme o formato. Um arquivo válido pelo servidor ainda depende dos codecs e visualizadores do navegador.
