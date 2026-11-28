export type PetStatus = 'adoption' | 'lost' | 'found' | 'resolved';
export type Species = 'dog' | 'cat' | 'other';
export type Gender = 'male' | 'female' | 'unknown';
export type Size = 'small' | 'medium' | 'large';
export type ResolutionType = 'reunited_roquito' | 'reunited_other' | 'adopted' | 'other';
export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

export type LatLng = { lat: number; lng: number };

export type Pet = {
  id: string;
  owner_id: string;
  name: string;
  species: Species;
  breed: string | null;
  age: string | null;
  gender: Gender | null;
  size: Size | null;
  status: PetStatus;
  description: string;
  location_text: string;
  lat: number | null;
  lng: number | null;
  photos: string[];
  contact_phone: string;
  contact_phone2: string | null;
  contact_email: string | null;
  instagram: string | null;
  facebook: string | null;
  resolution_type: ResolutionType | null;
  resolved_at: string | null;
  ai_description?: AiDescription | null;
  lost_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PetCard = Pet & {
  owner_name: string;
  owner_verified: boolean;
  cover_url: string | null;
};

export type Profile = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  verification_status: VerificationStatus;
  home_lat: number | null;
  home_lng: number | null;
  alerts_enabled: boolean;
  alert_radius_km: number;
  created_at: string;
};

export type AiDescription = {
  species: Species;
  breed_guess: string;
  colors: string[];
  size: Size;
  coat: string;
  estimated_age: string;
  distinctive_marks: string[];
  collar: string;
  suggested_description: string;
};

export type NotificationType = 'match' | 'nearby_lost' | 'sighting' | 'found_report';

export type AppNotification = {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  pet_id: string | null;
  match_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type MatchStatus = 'pending' | 'confirmed' | 'dismissed';

export type Match = {
  id: string;
  lost_pet_id: string;
  found_pet_id: string | null;
  finder_id: string | null;
  finder_photo_url: string | null;
  finder_phone: string | null;
  finder_lat: number | null;
  finder_lng: number | null;
  score: number;
  reasons: string[];
  status: MatchStatus;
  created_at: string;
};

export type MatchView = Match & { lost: PetCard; found: PetCard | null };

export type SearchResult = { pet: PetCard; score: number; reasons: string[] };

export type Sighting = {
  id: string;
  pet_id: string;
  reporter_id: string | null;
  reporter_name: string | null;
  photo_url: string | null;
  lat: number;
  lng: number;
  note: string | null;
  seen_at: string;
  ai_confidence: number | null;
  created_at: string;
};
