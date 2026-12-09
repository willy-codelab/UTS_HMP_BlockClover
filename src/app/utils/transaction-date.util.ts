const jakartaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getJakartaDateKey(dateValue: string): string {
  const date = new Date(dateValue);
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError(`Tanggal transaksi tidak valid: ${dateValue}`);
  }

  const parts = jakartaDateFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('Tidak dapat menentukan tanggal Asia/Jakarta.');
  }

  return `${year}-${month}-${day}`;
}

export function formatJakartaDay(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00+07:00`);
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}
