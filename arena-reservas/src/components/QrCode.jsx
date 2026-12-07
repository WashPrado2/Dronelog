import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

export function QrCode({ texto, rotulo = 'QR Code' }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(texto)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
  }, [texto])
  return <div className="qr" role="img" aria-label={rotulo} dangerouslySetInnerHTML={{ __html: svg }} />
}
