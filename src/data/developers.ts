export interface DeveloperMember {
  id: string;
  badge: string;
  name: string;
  role: string;
  bio: string;
  photo: string;
  socials: {
    instagram?: string;
    linkedin?: string;
  };
}

/**
 * Data Tim Pengembang (2 Anggota).
 * Foto sementara menggunakan placeholder di /assets/pengembang/.
 * Silakan ganti nama, deskripsi, foto, dan URL sosial media sesuai data tim asli.
 */
export const DEVELOPER_TEAM: DeveloperMember[] = [
  {
    id: "dev-1",
    badge: "Lead Developer",
    name: "Riski Abdoli",
    role: "Fullstack & System Architect",
    bio: "Merancang arsitektur database, API absensi berbasis GPS geofencing, serta integrasi dashboard monitoring admin.",
    photo: "/assets/pengembang/abdoli.jpeg",
    socials: {
      instagram: "https://www.instagram.com/riskiabdoli/",
      linkedin: "https://www.linkedin.com/in/riskiabdoli/",
    },
  },
  {
    id: "dev-2",
    badge: "UI/UX & Frontend",
    name: "Fatreisya Ayu Miranda",
    role: "UI/UX Designer & Frontend Developer",
    bio: "Mendesain antarmuka mobile-first bertema modern glassmorphism serta alur pengalaman pengguna yang responsif dan nyaman.",
    photo: "/assets/pengembang/fototea.jpg",
    socials: {
      instagram: "https://www.instagram.com/fatreisyaa/",
      linkedin: "https://www.linkedin.com/in/fatreisya/",
    },
  },
];