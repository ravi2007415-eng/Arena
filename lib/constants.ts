import type { SportType } from "./types";

export const SPORTS: {
  id: SportType;
  labelEn: string;
  labelTa: string;
}[] = [
  { id: "Volleyball", labelEn: "Volleyball", labelTa: "கைப்பந்து" },
  { id: "Cricket", labelEn: "Cricket", labelTa: "கிரிக்கெட்" },
  { id: "Football", labelEn: "Football", labelTa: "கால்பந்து" },
  { id: "Kabaddi", labelEn: "Kabaddi", labelTa: "கபடி" },
  { id: "Athletics", labelEn: "Athletics", labelTa: "தடகளம்" },
  { id: "Basketball", labelEn: "Basketball", labelTa: "கூடைப்பந்து" },
  { id: "Badminton", labelEn: "Badminton", labelTa: "பேட்மிண்டன்" },
  { id: "Other", labelEn: "Other", labelTa: "பிற" },
];

export interface DistrictInfo {
  name: string;
  nameTa: string;
  lat: number;
  lng: number;
}

// All 38 districts of Tamil Nadu with approximate headquarters coordinates
// Used for free client-side "Near Me" sorting when the athlete allows location.
export const TAMIL_NADU_DISTRICTS: DistrictInfo[] = [
  { name: "Ariyalur", nameTa: "அரியலூர்", lat: 11.1401, lng: 79.0786 },
  { name: "Chengalpattu", nameTa: "செங்கல்பட்டு", lat: 12.6921, lng: 79.976 },
  { name: "Chennai", nameTa: "சென்னை", lat: 13.0827, lng: 80.2707 },
  { name: "Coimbatore", nameTa: "கோயம்புத்தூர்", lat: 11.0168, lng: 76.9558 },
  { name: "Cuddalore", nameTa: "கடலூர்", lat: 11.748, lng: 79.7714 },
  { name: "Dharmapuri", nameTa: "தருமபுரி", lat: 12.1211, lng: 78.1582 },
  { name: "Dindigul", nameTa: "திண்டுக்கல்", lat: 10.3673, lng: 77.9803 },
  { name: "Erode", nameTa: "ஈரோடு", lat: 11.341, lng: 77.7172 },
  { name: "Kallakurichi", nameTa: "கள்ளக்குறிச்சி", lat: 11.7384, lng: 78.9639 },
  { name: "Kancheepuram", nameTa: "காஞ்சிபுரம்", lat: 12.8342, lng: 79.7036 },
  { name: "Kanniyakumari", nameTa: "கன்னியாகுமரி", lat: 8.0883, lng: 77.5385 },
  { name: "Karur", nameTa: "கரூர்", lat: 10.9601, lng: 78.0766 },
  { name: "Krishnagiri", nameTa: "கிருஷ்ணகிரி", lat: 12.5186, lng: 78.2137 },
  { name: "Madurai", nameTa: "மதுரை", lat: 9.9252, lng: 78.1198 },
  { name: "Mayiladuthurai", nameTa: "மயிலாடுதுறை", lat: 11.1018, lng: 79.652 },
  { name: "Nagapattinam", nameTa: "நாகப்பட்டினம்", lat: 10.7672, lng: 79.8449 },
  { name: "Namakkal", nameTa: "நாமக்கல்", lat: 11.2189, lng: 78.1674 },
  { name: "Nilgiris", nameTa: "நீலகிரி", lat: 11.4102, lng: 76.695 },
  { name: "Perambalur", nameTa: "பெரம்பலூர்", lat: 11.2342, lng: 78.8807 },
  { name: "Pudukkottai", nameTa: "புதுக்கோட்டை", lat: 10.3797, lng: 78.8208 },
  { name: "Ramanathapuram", nameTa: "இராமநாதபுரம்", lat: 9.3639, lng: 78.8395 },
  { name: "Ranipet", nameTa: "ராணிப்பேட்டை", lat: 12.927, lng: 79.333 },
  { name: "Salem", nameTa: "சேலம்", lat: 11.6643, lng: 78.146 },
  { name: "Sivaganga", nameTa: "சிவகங்கை", lat: 9.8433, lng: 78.4809 },
  { name: "Tenkasi", nameTa: "தென்காசி", lat: 8.9591, lng: 77.3152 },
  { name: "Thanjavur", nameTa: "தஞ்சாவூர்", lat: 10.787, lng: 79.1378 },
  { name: "Theni", nameTa: "தேனி", lat: 10.0104, lng: 77.4768 },
  { name: "Thoothukudi", nameTa: "தூத்துக்குடி", lat: 8.7642, lng: 78.1348 },
  { name: "Tiruchirappalli", nameTa: "திருச்சிராப்பள்ளி", lat: 10.7905, lng: 78.7047 },
  { name: "Tirunelveli", nameTa: "திருநெல்வேலி", lat: 8.7139, lng: 77.7567 },
  { name: "Tirupathur", nameTa: "திருப்பத்தூர்", lat: 12.495, lng: 78.5678 },
  { name: "Tiruppur", nameTa: "திருப்பூர்", lat: 11.1085, lng: 77.3411 },
  { name: "Tiruvallur", nameTa: "திருவள்ளூர்", lat: 13.1439, lng: 79.9089 },
  { name: "Tiruvannamalai", nameTa: "திருவண்ணாமலை", lat: 12.2253, lng: 79.0747 },
  { name: "Tiruvarur", nameTa: "திருவாரூர்", lat: 10.7661, lng: 79.6344 },
  { name: "Vellore", nameTa: "வேலூர்", lat: 12.9165, lng: 79.1325 },
  { name: "Viluppuram", nameTa: "விழுப்புரம்", lat: 11.9401, lng: 79.4861 },
  { name: "Virudhunagar", nameTa: "விருதுநகர்", lat: 9.568, lng: 77.9624 },
];

export const DISTRICT_NAMES = TAMIL_NADU_DISTRICTS.map((d) => d.name);

export const REPORT_REASONS = [
  "Fake or misleading tournament details",
  "Wrong dates, venue, or entry fee",
  "Duplicate notice",
  "Spam or inappropriate poster",
  "Tournament cancelled by organizer",
] as const;

export const MAX_POSTER_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_POSTER_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
