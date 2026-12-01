/**
 * Opens the system file picker for a single file: the camera or a PDF on
 * phones. The input stays in the document while open, since a detached one
 * may be collected or never fire `change` while a slow camera app is in front.
 */
export function pickFile(
  testId: string,
  onPick: (file: File) => void,
  accept = 'image/*,application/pdf',
): void {
  document.querySelector(`[data-test="${testId}"]`)?.remove();
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.hidden = true;
  input.dataset.test = testId;
  input.addEventListener(
    'change',
    () => {
      const file = input.files?.[0];
      input.remove();
      if (file) {
        onPick(file);
      }
    },
    { once: true },
  );
  input.addEventListener('cancel', () => input.remove(), { once: true });
  document.body.append(input);
  input.click();
}
