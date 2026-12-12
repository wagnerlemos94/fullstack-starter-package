/** Reduz o upload sem aumentar o arquivo nem alterar fotos que o navegador não consegue decodificar. */
export async function otimizarImagem(arquivo: File): Promise<File> {
  if (
    typeof createImageBitmap === 'undefined' ||
    !['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)
  )
    return arquivo;
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(arquivo);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return arquivo;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85),
    );
    if (!blob || blob.size >= arquivo.size) return arquivo;
    return new File(
      [blob],
      arquivo.name.replace(/\.[^.]+$/, '') + (blob.type === 'image/webp' ? '.webp' : '.png'),
      { type: blob.type, lastModified: arquivo.lastModified },
    );
  } catch {
    return arquivo;
  } finally {
    bitmap?.close();
  }
}
