// IDs are part of the multiplayer protocol.
export const courses = [
  { id: 'bay', name: 'Teluk Surya', km: '2.1' },
  { id: 'desa', name: 'Desa Padi Emas', km: '3.4' },
];
export const validLaps = (n) => Number.isInteger(n) && n >= 1 && n <= 10;
