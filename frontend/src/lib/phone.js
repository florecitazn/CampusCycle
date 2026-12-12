export function normalizePhone(value) {
  let v = String(value || "").replace(/[\s\-().]/g, "");
  if (v.startsWith("0")) v = "+62" + v.slice(1);
  else if (v.startsWith("62")) v = "+" + v;
  return v;
}

export const isValidPhone = (v) => /^\+?[0-9]{9,15}$/.test(v);

export const waLink = (phone) =>
  `https://wa.me/${String(phone || "").replace(/\D/g, "")}`;