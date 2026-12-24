// The QR code on a machine holds its machine ID: either the ID alone, or a
// link with the ID in its mid parameter, such as http://example.com?mid=10001
// (a # before the ID, also written %23, is allowed). Returns null for any
// other code, such as mid=7abc.
export const machineIdFromQr = (text: string): number | null => {
  const value = text.trim();
  const match =
    value.match(/^(?:#|%23)?(\d{1,9})$/) ??
    value.match(/[?&]mid=(?:#|%23)?(\d{1,9})(?![^&#\s])/i);
  return match ? Number(match[1]) : null;
};
