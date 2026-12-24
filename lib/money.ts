export const MAX_FEE = 20_000;
export const peso = (amount: number) => `₱${amount.toLocaleString('en-PH')}`;
export const feeText = (fee: number | null) => (fee === null ? 'Fee not listed' : fee === 0 ? 'Free' : peso(fee));
