/** Standard fields and their common conditions. The dropdowns start from these. */
export const SPECIALIZATIONS: Record<string, string[]> = {
  Cardiology: ["Hypertension", "Arrhythmia", "Coronary artery disease"],
  Dermatology: ["Dermatitis", "Acne", "Psoriasis"],
  Endocrinology: ["Type 2 diabetes", "Thyroid disorder"],
  "General Medicine": ["Routine checkup", "Fever", "Seasonal allergies"],
  Neurology: ["Migraine", "Epilepsy", "Stroke recovery"],
  Orthopedics: ["Knee pain", "Back pain", "Fracture"],
  Pediatrics: ["Routine checkup", "Asthma", "Fever"],
  Pulmonology: ["Asthma", "Bronchitis"],
};

export const GENDERS = ["female", "male", "other"] as const;
export const PATIENT_STATUSES = ["under_treatment", "stable", "follow_up"] as const;

export type Gender = (typeof GENDERS)[number];
export type PatientStatus = (typeof PATIENT_STATUSES)[number];
