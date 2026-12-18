// IDs are part of the multiplayer protocol.
export const courses = [
  { id: 'bay', name: 'Teluk Surya', km: '2.1', itemRows: [1.25, 6.5, 9.2, 12.5, 16.4, 21.6] },
  {
    id: 'desa',
    name: 'Desa Padi Emas',
    km: '3.4',
    itemRows: [1.25, 5.35, 8.4, 11.6, 15.5, 19.3, 23.5, 26.4, 29.2],
  },
];
export const boxOffsets = [-8, -4, 0, 4, 8];
export const boxRespawn = 2;
export const validLaps = (n) => Number.isInteger(n) && n >= 1 && n <= 10;
