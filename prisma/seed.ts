import { PrismaClient, Gender, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash("admin123", 10);
  const employeePasswordHash = await bcrypt.hash("bbpom123", 10);

  // 1. Seed Site BBPOM Palembang
  let bbpomSite = await prisma.site.findFirst({
    where: { name: "BBPOM Palembang" },
  });

  if (!bbpomSite) {
    bbpomSite = await prisma.site.create({
      data: {
        name: "BBPOM Palembang",
        clientName: "Balai Besar POM di Palembang",
        address: "Jl. Pangeran Ratu, Jakabaring, Kec. Seberang Ulu I, Kota Palembang, Sumatera Selatan",
        latitude: -3.0168,
        longitude: 104.7736,
        radiusMeters: 150,
        isActive: true,
      },
    });
  }

  // 2. Seed Positions (Driver diizinkan absen dinas luar dengan keterangan wajib)
  const positionNames = [
    {
      name: "Front Office",
      allowOutsideRadius: false,
      wfhDays: "5",
      offDays: "6,0",
      description: "Petugas layanan depan / resepsionis (WFH Jumat, Libur Sabtu & Minggu)",
    },
    {
      name: "Cleaning Service",
      allowOutsideRadius: false,
      wfhDays: null,
      offDays: null,
      description: "Petugas kebersihan area gedung",
    },
    {
      name: "Driver",
      allowOutsideRadius: true,
      wfhDays: null,
      offDays: null,
      description: "Pengemudi operasional kantor (diizinkan absen dinas luar)",
    },
    {
      name: "Security",
      allowOutsideRadius: false,
      wfhDays: null,
      offDays: null,
      description: "Petugas keamanan gedung (Shift Pagi & Malam)",
    },
  ];

  const positionsMap: Record<string, number> = {};
  for (const pos of positionNames) {
    const record = await prisma.position.upsert({
      where: { name: pos.name },
      update: {
        description: pos.description,
        allowOutsideRadius: pos.allowOutsideRadius,
        wfhDays: pos.wfhDays,
        offDays: pos.offDays,
      },
      create: {
        name: pos.name,
        allowOutsideRadius: pos.allowOutsideRadius,
        wfhDays: pos.wfhDays,
        offDays: pos.offDays,
        description: pos.description,
      },
    });
    positionsMap[pos.name] = record.id;
  }

  // 2b. Seed aturan jam kerja khusus hari Jumat (-30 menit) untuk Front Office & Cleaning Service
  const fridayEarlyOutPositions = ["Front Office", "Cleaning Service"];
  for (const posName of fridayEarlyOutPositions) {
    const posId = positionsMap[posName];
    if (!posId) continue;
    await prisma.positionWorkSchedule.upsert({
      where: {
        positionId_dayOfWeek: {
          positionId: posId,
          dayOfWeek: 5, // Jumat
        },
      },
      update: {
        mode: "EARLY_OUT",
        earlyOutMinutes: 30,
        customStartTime: null,
        customEndTime: null,
        notes: "Pulang lebih cepat 30 menit khusus hari Jumat",
      },
      create: {
        positionId: posId,
        dayOfWeek: 5,
        mode: "EARLY_OUT",
        earlyOutMinutes: 30,
        notes: "Pulang lebih cepat 30 menit khusus hari Jumat",
      },
    });
  }

  // 3. Seed Shifts
  const shiftsData = [
    {
      name: "Reguler",
      startTime: "07:30",
      endTime: "16:00",
      isOvernight: false,
      lateToleranceMinutes: 30,
    },
    {
      name: "Cleaning Service",
      startTime: "07:00",
      endTime: "17:00",
      isOvernight: false,
      lateToleranceMinutes: 30,
    },
    {
      name: "Security Shift Pagi",
      startTime: "08:00",
      endTime: "20:00",
      isOvernight: false,
      lateToleranceMinutes: 30,
    },
    {
      name: "Security Shift Malam",
      startTime: "20:00",
      endTime: "08:00",
      isOvernight: true,
      lateToleranceMinutes: 30,
    },
  ];

  const shiftsMap: Record<string, number> = {};
  for (const s of shiftsData) {
    const record = await prisma.shift.upsert({
      where: { name: s.name },
      update: {
        startTime: s.startTime,
        endTime: s.endTime,
        isOvernight: s.isOvernight,
        lateToleranceMinutes: s.lateToleranceMinutes,
      },
      create: s,
    });
    shiftsMap[s.name] = record.id;
  }

  // 4. Seed Admin User
  await prisma.user.upsert({
    where: { nik: "ADMIN001" },
    update: {},
    create: {
      nik: "ADMIN001",
      name: "Administrator Dapensi",
      email: "admin@dapensi.co.id",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      companyName: "Dapensi Trio Usaha",
      isActive: true,
    },
  });

  // 5. Seed 18 Karyawan Outsourcing BBPOM Palembang (PT Dapensi Trio Usaha)
  const employees: Array<{
    name: string;
    gender: Gender;
    nik: string;
    position: string;
    email: string;
    shift: string;
  }> = [
    {
      name: "Winda Ayu Pratiwi, A.Md.",
      gender: Gender.PEREMPUAN,
      nik: "1671086707970003",
      position: "Front Office",
      email: "windaayupratiwi1526@gmail.com",
      shift: "Reguler",
    },
    {
      name: "Nurshabrina Alyani K, S.Kom",
      gender: Gender.PEREMPUAN,
      nik: "1671156712990002",
      position: "Front Office",
      email: "alyanikurnia@gmail.com",
      shift: "Reguler",
    },
    {
      name: "Meldiana",
      gender: Gender.PEREMPUAN,
      nik: "1671024905870019",
      position: "Cleaning Service",
      email: "meldianareif@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "Rini Anggraini",
      gender: Gender.PEREMPUAN,
      nik: "1671136009900001",
      position: "Cleaning Service",
      email: "rini20091990@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "Kartini",
      gender: Gender.PEREMPUAN,
      nik: "1671024205960018",
      position: "Cleaning Service",
      email: "kartinisandy4@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "M. Faisal",
      gender: Gender.LAKI_LAKI,
      nik: "1671052104820008",
      position: "Cleaning Service",
      email: "faisal210481@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "Najirun",
      gender: Gender.LAKI_LAKI,
      nik: "1671030704830006",
      position: "Cleaning Service",
      email: "najirun6@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "Agus Priyono",
      gender: Gender.LAKI_LAKI,
      nik: "1671141008850008",
      position: "Cleaning Service",
      email: "aguspriy100885@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "Yudas Yulis Ariyanto",
      gender: Gender.LAKI_LAKI,
      nik: "1605211703040001",
      position: "Cleaning Service",
      email: "yudasyulisariyanto@gmail.com",
      shift: "Cleaning Service",
    },
    {
      name: "Edi Oktavian Pajri",
      gender: Gender.LAKI_LAKI,
      nik: "1608010910840004",
      position: "Driver",
      email: "edipajri09@gmail.com",
      shift: "Reguler",
    },
    {
      name: "Ketut Kristian Adinata, A.Ma.",
      gender: Gender.LAKI_LAKI,
      nik: "1703072112850001",
      position: "Driver",
      email: "adinataketutkristian@gmail.com",
      shift: "Reguler",
    },
    {
      name: "Fabianus Dodi Mujiono",
      gender: Gender.LAKI_LAKI,
      nik: "1605215603040001",
      position: "Driver",
      email: "fabianus140425@gmail.com",
      shift: "Reguler",
    },
    {
      name: "Rizal Effendi",
      gender: Gender.LAKI_LAKI,
      nik: "1671122210790005",
      position: "Security",
      email: "effendirizal@gmail.com",
      shift: "Security Shift Pagi",
    },
    {
      name: "Muhammad Ikhsan",
      gender: Gender.LAKI_LAKI,
      nik: "1671122107000003",
      position: "Security",
      email: "ikhsandeck@gmail.com",
      shift: "Security Shift Pagi",
    },
    {
      name: "Indra Mulyadi",
      gender: Gender.LAKI_LAKI,
      nik: "1671032807810002",
      position: "Security",
      email: "indrajangkar93@gmail.com",
      shift: "Security Shift Pagi",
    },
    {
      name: "Rico Rivaldo",
      gender: Gender.LAKI_LAKI,
      nik: "1671140109850007",
      position: "Security",
      email: "ricorivaldo085@gmail.com",
      shift: "Security Shift Malam",
    },
    {
      name: "Febriansyah",
      gender: Gender.LAKI_LAKI,
      nik: "1671070802910010",
      position: "Security",
      email: "arifebri9191@gmail.com",
      shift: "Security Shift Malam",
    },
    {
      name: "Mario Nopareza",
      gender: Gender.LAKI_LAKI,
      nik: "1671121011970003",
      position: "Security",
      email: "noparezario@gmail.com",
      shift: "Security Shift Malam",
    },
  ];

  for (const emp of employees) {
    await prisma.user.upsert({
      where: { nik: emp.nik },
      update: {
        name: emp.name,
        gender: emp.gender,
        email: emp.email,
        positionId: positionsMap[emp.position],
        siteId: bbpomSite.id,
        shiftId: shiftsMap[emp.shift],
        companyName: "Dapensi Trio Usaha",
      },
      create: {
        nik: emp.nik,
        name: emp.name,
        gender: emp.gender,
        email: emp.email,
        passwordHash: employeePasswordHash,
        role: Role.OUTSOURCING,
        positionId: positionsMap[emp.position],
        companyName: "Dapensi Trio Usaha",
        siteId: bbpomSite.id,
        shiftId: shiftsMap[emp.shift],
        isActive: true,
      },
    });
  }

  console.log("Seed selesai: 1 Admin, 1 Site, 4 Jabatan, 4 Shift, 18 Karyawan.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
