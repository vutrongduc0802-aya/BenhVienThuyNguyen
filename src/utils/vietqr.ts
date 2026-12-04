/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VietnamBankInfo {
  bin: string;
  shortName: string;
  code: string;
  name: string;
}

export const VIETNAM_BANKS: VietnamBankInfo[] = [
  { bin: '970415', shortName: 'VietinBank', code: 'ICB', name: 'Ngân hàng TMCP Công Thương Việt Nam (VietinBank)' },
  { bin: '970436', shortName: 'Vietcombank', code: 'VCB', name: 'Ngân hàng TMCP Ngoại Thương Việt Nam (Vietcombank)' },
  { bin: '970418', shortName: 'BIDV', code: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)' },
  { bin: '970422', shortName: 'MBBank', code: 'MB', name: 'Ngân hàng TMCP Quân Đội (MBBank)' },
  { bin: '970407', shortName: 'Techcombank', code: 'TCB', name: 'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)' },
  { bin: '970416', shortName: 'ACB', code: 'ACB', name: 'Ngân hàng TMCP Á Châu (ACB)' },
  { bin: '970405', shortName: 'Agribank', code: 'VBA', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn (Agribank)' },
  { bin: '970432', shortName: 'VPBank', code: 'VPB', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)' },
  { bin: '970423', shortName: 'TPBank', code: 'TPB', name: 'Ngân hàng TMCP Tiên Phong (TPBank)' },
  { bin: '970403', shortName: 'Sacombank', code: 'STB', name: 'Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)' },
  { bin: '970437', shortName: 'HDBank', code: 'HDB', name: 'Ngân hàng TMCP Phát triển TP.HCM (HDBank)' },
  { bin: '970448', shortName: 'OCB', code: 'OCB', name: 'Ngân hàng TMCP Phương Đông (OCB)' },
  { bin: '970441', shortName: 'VIB', code: 'VIB', name: 'Ngân hàng TMCP Quốc Tế Việt Nam (VIB)' },
  { bin: '970426', shortName: 'MSB', code: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam (MSB)' },
  { bin: '970443', shortName: 'SHB', code: 'SHB', name: 'Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)' },
  { bin: '970449', shortName: 'LPBank', code: 'LPB', name: 'Ngân hàng TMCP Lộc Phát Việt Nam (LPBank)' },
  { bin: '970440', shortName: 'SeABank', code: 'SEAB', name: 'Ngân hàng TMCP Đông Nam Á (SeABank)' },
  { bin: '970431', shortName: 'Eximbank', code: 'EIB', name: 'Ngân hàng TMCP Xuất Nhập Khẩu (Eximbank)' },
];

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function sanitizeVietQrMemo(memo: string): string {
  return stripVietnameseDiacritics(memo || '')
    .replace(/[^A-Za-z0-9\s\-./]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);
}

export function sanitizeAccountNumber(accountNumber: string): string {
  return (accountNumber || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
}

function tlv(tag: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface BuildVietQrOptions {
  bankBin: string;
  accountNumber: string;
  amount?: number;
  memo?: string;
}

/**
 * Generates an EMVCo / NAPAS 247 VietQR compliant payload string.
 * Scanning this QR code with any Vietnamese banking app (or MoMo/ZaloPay)
 * automatically pre-fills the beneficiary bank, account number, exact VND amount,
 * and transfer description.
 */
export function buildVietQrPayload({
  bankBin,
  accountNumber,
  amount = 0,
  memo = '',
}: BuildVietQrOptions): string {
  const cleanBin = (bankBin || '970415').replace(/\D/g, '').slice(0, 6);
  const cleanAccount = sanitizeAccountNumber(accountNumber) || '1018594235489';
  const roundedAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleanMemo = sanitizeVietQrMemo(memo);

  const bankBeneficiary = tlv('00', cleanBin) + tlv('01', cleanAccount);
  const napasAccountInfo =
    tlv('00', 'A000000727') + tlv('01', bankBeneficiary) + tlv('02', 'QRIBFTTA');

  const segments: string[] = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', roundedAmount > 0 ? '12' : '11'), // 12 = Dynamic QR (amount prefilled), 11 = Static
    tlv('38', napasAccountInfo), // Consumer Account Info (NAPAS 24/7)
    tlv('53', '704'), // Currency Code: VND (704)
  ];

  if (roundedAmount > 0) {
    segments.push(tlv('54', String(roundedAmount)));
  }

  segments.push(tlv('58', 'VN')); // Country Code

  if (cleanMemo) {
    segments.push(tlv('62', tlv('08', cleanMemo))); // Purpose / Payment Reference
  }

  const bodyWithCrcTag = `${segments.join('')}6304`;
  const crc = crc16Ccitt(bodyWithCrcTag);
  return `${bodyWithCrcTag}${crc}`;
}
