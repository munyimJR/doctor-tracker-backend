/** Made-up records for development and demonstration. No real people are included. */
import { faker } from "@faker-js/faker";
import { Types } from "mongoose";
import { PATIENT_STATUSES, SPECIALIZATIONS } from "../config/medical.js";
import { formatCode } from "../modules/counters/counter.model.js";

const FEMALE_NAMES = [
  "Farhana",
  "Nusrat",
  "Tahmina",
  "Sadia",
  "Maliha",
  "Rumana",
  "Ishrat",
  "Sharmin",
  "Tasnim",
  "Afroza",
];
const MALE_NAMES = [
  "Arif",
  "Tanvir",
  "Mahmud",
  "Rakib",
  "Shafiq",
  "Imran",
  "Nayeem",
  "Sabbir",
  "Fahim",
  "Rezaul",
];
const LAST_NAMES = [
  "Rahman",
  "Hossain",
  "Ahmed",
  "Chowdhury",
  "Karim",
  "Islam",
  "Sarker",
  "Khan",
  "Haque",
  "Siddique",
  "Talukder",
  "Mia",
];
const HOSPITALS = [
  "Dhaka Central Hospital",
  "Green Life Medical Center",
  "Chattogram City Hospital",
  "Sylhet General Hospital",
  "Rajshahi Care Clinic",
  "Khulna Community Hospital",
];
/** Repeated entries make some fields more common than others. */
const SPECIALIZATION_MIX = [
  "Cardiology",
  "General Medicine",
  "Neurology",
  "Cardiology",
  "Pediatrics",
  "General Medicine",
  "Orthopedics",
  "Cardiology",
  "Dermatology",
  "Endocrinology",
  "General Medicine",
  "Pulmonology",
  "Pediatrics",
];

const DAY_MS = 86_400_000;

const phone = () => `+880 1700-${faker.string.numeric(6)}`;

/** Random past moments, oldest first. A bias above 1 favors recent weeks. */
function pastDates(count: number, maxDays: number, bias: number) {
  const now = Date.now();
  return Array.from({ length: count }, () => {
    const age = faker.number.float({ min: 0, max: 1 }) ** bias * maxDays * DAY_MS;
    return new Date(now - age);
  }).sort((a, b) => a.getTime() - b.getTime());
}

export function createSampleData({ doctorCount = 48, patientCount = 1248 } = {}) {
  // The same seed gives the same names and values on every run.
  faker.seed(2026);

  const doctors = pastDates(doctorCount, 540, 1).map((createdAt, index) => {
    const first = faker.helpers.arrayElement(
      faker.datatype.boolean() ? FEMALE_NAMES : MALE_NAMES,
    );
    const last = faker.helpers.arrayElement(LAST_NAMES);

    return {
      _id: new Types.ObjectId(),
      code: formatCode("doctor", index + 1),
      name: `Dr. ${first} ${last}`,
      specialization: SPECIALIZATION_MIX[index % SPECIALIZATION_MIX.length]!,
      hospital: faker.helpers.arrayElement(HOSPITALS),
      phone: phone(),
      email: `${first}.${last}${index + 1}@example.com`.toLowerCase(),
      createdAt,
      updatedAt: createdAt,
    };
  });

  const patients = pastDates(patientCount, 240, 1.4).map((createdAt, index) => {
    const gender = faker.helpers.arrayElement(["female", "male"] as const);
    // A patient can only belong to a doctor who had already joined.
    const joined = doctors.filter((doctor) => doctor.createdAt <= createdAt);
    const doctor = faker.helpers.arrayElement(joined.length ? joined : [doctors[0]!]);
    const firstNames = gender === "female" ? FEMALE_NAMES : MALE_NAMES;

    return {
      code: formatCode("patient", index + 1),
      name: `${faker.helpers.arrayElement(firstNames)} ${faker.helpers.arrayElement(LAST_NAMES)}`,
      age: faker.number.int({ min: 2, max: 79 }),
      gender,
      phone: phone(),
      condition: faker.helpers.arrayElement(SPECIALIZATIONS[doctor.specialization]!),
      status: faker.helpers.arrayElement(PATIENT_STATUSES),
      doctor: doctor._id,
      createdAt,
      updatedAt: createdAt,
    };
  });

  return { doctors, patients };
}
