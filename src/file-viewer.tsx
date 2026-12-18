import { useEffect, useState } from 'react'
import { assetUrl, useContent, VisibleFiles } from './cms'
import { say, type Locale } from './data'
import type { ContentFile } from './content'

export default function FileViewer({ file, locale }: { file: ContentFile; locale: Locale }) {
  const { content, privateView } = useContent()
  const url = assetUrl(file, privateView)
  const [text, setText] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const t = (pt: string, en: string) => say(locale, pt, en)
  useEffect(() => {
    if (file.kind !== 'text') return
    const controller = new AbortController()
    fetch(url, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('File unavailable')
      return response.text()
    }).then(setText, () => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [url, file.kind])
  if (file.kind === 'folder') return <article className="document"><h3>{file.name}</h3>
    {content.files.some(item => item.parent === file.id) ? <VisibleFiles files={content.files.filter(item => item.parent === file.id)} locale={locale}/> :
      <p>{t('Pasta vazia.', 'This folder is empty.')}</p>}</article>
  return <div className="file-viewer">
    <header><strong>{file.name}</strong><a className="bevel external-action" href={assetUrl(file, privateView, true)} download>{t('Baixar', 'Download')}</a></header>
    {failed ? <p role="alert">{t('Arquivo indisponível.', 'File unavailable.')}</p> :
      file.kind === 'image' ? <img src={url} alt={file.name} onError={() => setFailed(true)}/> :
      file.kind === 'pdf' ? <iframe src={url} title={file.name} sandbox="allow-same-origin"/> :
      file.kind === 'text' ? <pre>{text ?? t('Carregando arquivo…', 'Loading file…')}</pre> :
      <p>{t('Formato não suportado.', 'Unsupported format.')}</p>}
  </div>
}
