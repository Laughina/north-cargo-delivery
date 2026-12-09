/** Переход между страницами без полной перезагрузки документа. */
export async function go(path: string): Promise<void> {
  const { navigate } = await import('astro:transitions/client');
  await navigate(path);
}
