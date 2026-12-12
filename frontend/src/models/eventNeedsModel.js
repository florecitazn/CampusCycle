import { inventoryItems } from "../data/inventoryItems.js";

const needRules = [
  {
    itemType: "microphone-wireless",
    itemName: "Microphone Wireless",
    category: "Audio & Sound System",
    terms: [
      "seminar",
      "pembicara",
      "presentasi",
      "tanya jawab",
      "moderator",
      "pidato",
      "sound system",
      "mikrofon",
    ],
    reason: "Mendukung pembicara, moderator, dan sesi tanya jawab.",
    quantityFor: (participants) => Math.max(1, Math.ceil(participants / 100)),
  },
  {
    itemType: "active-speaker",
    itemName: "Speaker Aktif 12 inch",
    category: "Audio & Sound System",
    terms: [
      "seminar",
      "pembukaan",
      "pentas",
      "musik",
      "sound system",
      "suara",
    ],
    reason: "Membantu suara acara terdengar merata oleh peserta.",
    quantityFor: (participants, location) =>
      Math.max(1, Math.ceil(participants / (location === "Outdoor" ? 60 : 75))),
  },
  {
    itemType: "portable-backdrop",
    itemName: "Backdrop Portable",
    category: "Perlengkapan Acara",
    terms: ["seminar", "workshop", "konferensi", "panggung", "backdrop", "pembukaan"],
    reason: "Mendukung area panggung, latar acara, dan dokumentasi.",
    quantityFor: () => 1,
  },
  {
    itemType: "camera-tripod",
    itemName: "Tripod Kamera",
    category: "Dokumentasi",
    terms: ["dokumentasi", "foto", "fotografi", "video", "rekaman", "siaran"],
    reason: "Menjaga kamera stabil untuk dokumentasi foto atau video.",
    quantityFor: () => 1,
  },
  {
    itemType: "led-lighting",
    itemName: "Lighting LED",
    category: "Audio & Sound System",
    terms: ["pentas", "pertunjukan", "konser", "teater", "pencahayaan", "lighting"],
    reason: "Memberi pencahayaan tambahan untuk panggung atau pertunjukan.",
    quantityFor: (participants) => Math.max(1, Math.min(4, Math.ceil(participants / 100))),
  },
  {
    itemType: "roll-banner",
    itemName: "Roll Banner Stand",
    category: "Publikasi",
    terms: ["seminar", "workshop", "pameran", "expo", "bazaar", "publikasi"],
    reason: "Menyediakan media informasi dan penanda area acara.",
    quantityFor: () => 1,
  },
  {
    itemType: "flagpole",
    itemName: "Tiang Bendera",
    category: "Perlengkapan Acara",
    terms: ["upacara", "bendera", "seremoni", "peringatan", "apel"],
    reason: "Diperlukan untuk pengibaran bendera dalam seremoni.",
    quantityFor: () => 1,
  },
  {
    itemType: "percussion-set",
    itemName: "Set Perkusi",
    category: "Seni & Pertunjukan",
    terms: ["perkusi", "drum", "marching band", "kirab", "parade"],
    reason: "Mendukung iringan musik untuk parade atau pertunjukan.",
    quantityFor: () => 1,
  },
];

function normalizeText(value = "") {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ");
}

function overlapsPeriod(reservation, startDate, endDate) {
  return reservation.start <= endDate && startDate <= reservation.end;
}

export function getAvailabilityForPeriod(
  item,
  startDate,
  endDate,
  requiredQuantity = 1,
) {
  const reservedQuantity = item.reservations
    .filter((reservation) => overlapsPeriod(reservation, startDate, endDate))
    .reduce((total, reservation) => total + reservation.quantity, 0);
  const availableForPeriod = Math.max(0, item.availableQuantity - reservedQuantity);
  let availabilityStatus = "Tersedia";

  if (item.status === "Perlu Perbaikan") {
    availabilityStatus = "Perlu perbaikan";
  } else if (availableForPeriod === 0 && reservedQuantity > 0) {
    availabilityStatus = "Tidak tersedia pada periode ini";
  } else if (availableForPeriod < requiredQuantity) {
    availabilityStatus = "Stok tidak mencukupi";
  }

  return {
    availableForPeriod,
    availabilityStatus,
    isAvailable: availabilityStatus === "Tersedia",
  };
}

function matchInventory(need, startDate, endDate) {
  return inventoryItems
    .filter((item) => item.type === need.itemType)
    .map((item) => {
      const availability = getAvailabilityForPeriod(
        item,
        startDate,
        endDate,
        need.quantity,
      );
      const conditionScore = item.condition === "Sangat Baik" ? 2 : 1;

      return {
        ...item,
        ...availability,
        matchScore:
          (item.category === need.category ? 10 : 0) +
          (availability.isAvailable ? 100 : 0) +
          conditionScore,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

export function generateEventNeeds({
  eventName = "",
  eventType = "",
  description = "",
  location = "",
  specialNeeds = "",
  participants = 1,
  startDate = "",
  endDate = "",
}) {
  const context = normalizeText(
    [eventName, eventType, description, location, specialNeeds].join(" "),
  );
  const participantCount = Math.max(1, Number(participants) || 1);
  const needs = needRules
    .filter((rule) => rule.terms.some((term) => context.includes(normalizeText(term))))
    .map((rule) => {
      const quantity = rule.quantityFor(participantCount, location);
      const need = {
        itemType: rule.itemType,
        itemName: rule.itemName,
        category: rule.category,
        quantity,
        reason: rule.reason,
      };

      return { ...need, matches: matchInventory(need, startDate, endDate) };
    });

  return {
    needs,
    generatedAt: new Date().toISOString(),
    period: { startDate, endDate },
  };
}
