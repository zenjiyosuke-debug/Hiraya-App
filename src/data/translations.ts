import { FamilyRole } from '../types/family';
import { OfficialRuleItem, ViolationTier } from './defaultFamily';

export type Language = 'en' | 'tl';

export interface TranslationContent {
  nav: {
    roster: string;
    live: string;
    members: string;
    hub: string;
    media: string;
    chat: string;
    messages: string;
    attendance: string;
    quota: string;
    rules: string;
    violations: string;
    developer: string;
    languageLabel: string;
  };
  search: {
    placeholder: string;
    noMatches: string;
    openAction: string;
    clearLabel: string;
  };
  roster: {
    allLabel: string;
    showingCount: (displayed: number, total: number) => string;
    kicker: string;
    description: string;
    heroCta: string;
    ownerHeading: string;
    viewProfile: string;
    leadershipEyebrow: string;
    rolesHeading: string;
    rolesSubheading: string;
    viewDetails: string;
    noRoleHolders: string;
    showAllRoles: string;
    bigoIdLabel: string;
    copiedLabel: string;
    copyTitle: string;
  };
  rulesPreview: {
    heading: string;
    subtitle: string;
    viewAllCta: string;
    pillars: Array<{ title: string; target: 'rules' | 'hub' }>;
  };
  membersPage: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    totalBadge: (count: number) => string;
    ownerBadge: string;
    adminBadge: string;
    memberBadge: string;
    combatPointsLabel: string;
    filterPlaceholder: string;
    clearFilter: string;
    showingCount: (displayed: number, total: number) => string;
    noMatches: string;
  };
  attendance: {
    eyebrow: string;
    heading: string;
    intro: string;
    scheduleTitle: string;
    scheduleTime: string;
    scheduleBadge: string;
    scheduleNote: string;
    weekdayDays: string;
    weekdayBadge: string;
    weekdayTitle: string;
    weekdayDesc: string;
    weekendDays: string;
    weekendBadge: string;
    weekendTitle: string;
    weekendDesc: string;
    weekStripHeading: string;
    weekDays: Array<{ short: string; label: string; mode: 'family' | 'free' }>;
    familyBadgeShort: string;
    freeBadgeShort: string;
    ctaRules: string;
    ctaQuota: string;
  };
  quota: {
    eyebrow: string;
    heading: string;
    intro: string;
    viewPoster: string;
    posterTitle: string;
    posterSubtitle: string;
    requirementsTitle: string;
    points: string[];
    reminderTitle: string;
    reminders: string[];
    footerNote: string;
  };
  rules: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    viewHub: string;
    viewViolations: string;
    viewPoster: string;
    posterTitle: string;
    posterSubtitle: string;
    items: OfficialRuleItem[];
  };
  violations: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    readRules: string;
    viewPoster: string;
    posterTitle: string;
    posterSubtitle: string;
    tiers: ViolationTier[];
    calloutTitle: string;
    calloutBody: string;
    contactLeadership: string;
  };
  modals: {
    close: string;
    roleOverview: string;
    roleLabel: string;
    specialtyLabel: string;
    bigoIdLabel: string;
    copied: string;
    clickToEnlarge: string;
    developerHeader: string;
    developerCreator: string;
    developerRoleTitle: string;
    developerBio: string;
    developerSkillsHeading: string;
    developerSkills: Array<{ title: string; detail: string }>;
  };
  footer: {
    tagline: string;
    backToTop: string;
    visitsLabel: string;
    visitsLoading: string;
  };
  memberText: Record<string, { specialty: string; bio: string }>;
  roleLabels: Record<FamilyRole, string>;
}

export const TRANSLATIONS: Record<Language, TranslationContent> = {
  en: {
    nav: {
      roster: 'Creators & Roles',
      live: 'Live',
      members: 'Members',
      hub: 'Community Hub',
      media: 'Community',
      chat: 'Group Chat',
      messages: 'Messages',
      attendance: 'Daily Attendance',
      quota: 'Quota Policy',
      rules: 'Rules & Guides',
      violations: 'Violations',
      developer: 'Developer',
      languageLabel: 'Select language',
    },
    search: {
      placeholder:
        'Search creators, live hosts, members, Bigo / HIRAYA ID, rooms, rules, or guides...',
      noMatches: 'No matching member, role, policy, rule, or room found.',
      openAction: 'Open',
      clearLabel: 'Clear search',
    },
    roster: {
      allLabel: 'All',
      showingCount: (displayed, total) => `Showing ${displayed} of ${total} roles`,
      kicker: 'Official HIRAYA Family',
      description:
        'Your World. Your Stage. Live · Connect · Shine.',
      heroCta: 'Explore HIRAYA Community',
      ownerHeading: 'Platform Owner',
      viewProfile: 'View Profile',
      leadershipEyebrow: 'Leadership & Creators',
      rolesHeading: 'Official Community Roles',
      rolesSubheading:
        'Click any photo to view it enlarged, copy a HIRAYA ID, or open a card for full details.',
      viewDetails: 'View Details',
      noRoleHolders: 'No matching role holders found',
      showAllRoles: 'Show All Roles',
      bigoIdLabel: 'HIRAYA ID:',
      copiedLabel: 'Copied!',
      copyTitle: 'Click to copy HIRAYA ID',
    },
    rulesPreview: {
      heading: 'Community Rules',
      subtitle: "Let's keep our HIRAYA community united and respected.",
      viewAllCta: 'View All Rules',
      pillars: [
        { title: 'Respect Always', target: 'rules' },
        { title: 'No Drama', target: 'rules' },
        { title: 'Community Hub', target: 'hub' },
        { title: 'Be Loyal', target: 'rules' },
        { title: 'Support Each Other', target: 'rules' },
      ],
    },
    membersPage: {
      eyebrow: 'Official HIRAYA Community Directory',
      heading: 'Community Members',
      subtitle:
        'Verified members, creators, and hosts of HIRAYA with their avatars and ranks. Tap any avatar to enlarge.',
      totalBadge: (count) => `${count} Members`,
      ownerBadge: 'Owner',
      adminBadge: 'Admin',
      memberBadge: 'Member',
      combatPointsLabel: 'activity points:',
      filterPlaceholder: 'Search member name, username, or ID...',
      clearFilter: 'Reset',
      showingCount: (displayed, total) => `Showing ${displayed} of ${total} members`,
      noMatches: 'No community members matched your filter.',
    },
    attendance: {
      eyebrow: 'Official Schedule & Creator Dress Code',
      heading: 'Daily Attendance',
      intro:
        'Daily live check-in schedule and weekly avatar guidelines for HIRAYA members and official hosts.',
      scheduleTitle: 'Attendance Time Window',
      scheduleTime: '7:00 PM – 8:00 PM',
      scheduleBadge: 'Every Day · Daily Check-In',
      scheduleNote:
        'Official HIRAYA hosts and members check in for daily attendance between 7:00 PM and 8:00 PM.',
      weekdayDays: 'Monday – Friday',
      weekdayBadge: 'Required',
      weekdayTitle: 'Official Frame / Avatar',
      weekdayDesc:
        'From Monday to Friday, official roster hosts use their official HIRAYA badge/avatar during family attendance.',
      weekendDays: 'Saturday – Sunday',
      weekendBadge: 'Free Style Days',
      weekendTitle: 'Any Avatar Allowed',
      weekendDesc:
        'Every Saturday and Sunday, members are free to express themselves with any avatar while upholding respect and unity inside HIRAYA.',
      weekStripHeading: 'Weekly Schedule Overview',
      weekDays: [
        { short: 'MON', label: 'Monday', mode: 'family' },
        { short: 'TUE', label: 'Tuesday', mode: 'family' },
        { short: 'WED', label: 'Wednesday', mode: 'family' },
        { short: 'THU', label: 'Thursday', mode: 'family' },
        { short: 'FRI', label: 'Friday', mode: 'family' },
        { short: 'SAT', label: 'Saturday', mode: 'free' },
        { short: 'SUN', label: 'Sunday', mode: 'free' },
      ],
      familyBadgeShort: 'Official Frame',
      freeBadgeShort: 'Any Avatar',
      ctaRules: 'Read Rules (01–07)',
      ctaQuota: 'Quota Policy',
    },
    quota: {
      eyebrow: 'Announcement to All Official Hosts',
      heading: 'HIRAYA Quota Policy',
      intro:
        'Please take your PKs and Quotas seriously. Not everyone will always be able to cover for PKs you miss. We all have responsibilities, so please do your part.',
      viewPoster: 'View Official Poster',
      posterTitle: 'HIRAYA Quota Policy Announcement',
      posterSubtitle: 'Official Creator & Host Policy Poster',
      requirementsTitle: 'Host Requirements',
      points: [
        'Be active and make sure to complete your required live activity.',
        'Make sure to attend your assigned PKs.',
        'Ensure that you have a stable and reliable internet connection.',
        'Please cooperate and follow the arranged PK agreements. Do not be irresponsible when it is your turn.',
      ],
      reminderTitle: 'A Little Reminder to Everyone',
      reminders: [
        'You may not realize how much effort and stress our manager goes through just to arrange and coordinate your PKs. It is unfair when the manager puts in the effort organizing everything, only for some hosts not to show up.',
        'Please understand that your absence does not just affect you; it also affects the manager and the entire team.',
        'Let us practice Responsibility, Cooperation, and Respect for everyone’s effort.',
      ],
      footerNote: 'Be Active · Be Responsible · Live · Connect · Shine on HIRAYA',
    },
    rules: {
      eyebrow: 'General Rules (For All Members & Hosts)',
      heading: 'Official Rules & Guidelines',
      subtitle: 'One Family · One Goal · No Drama · Just Loyalty',
      viewHub: 'Community Hub',
      viewViolations: 'View Violations',
      viewPoster: 'View Official Poster',
      posterTitle: 'HIRAYA Official Community Rules & Guidelines',
      posterSubtitle: 'Live · Connect · Shine',
      items: [
        {
          number: '01',
          title: 'Respect',
          points: [
            'Respect everyone — owner, admins, hosts, and members.',
            'No disrespect, backstabbing, or bringing drama inside HIRAYA.',
          ],
        },
        {
          number: '02',
          title: 'Be Open (Communication Is Key)',
          points: [
            'If there is an issue, speak directly to the owner or admin.',
            'Do not bottle up issues or spread negativity to others.',
          ],
        },
        {
          number: '03',
          title: 'No to Sensitivity / Drama',
          points: [
            'Do not get offended or sulk over minor matters.',
            'Be mature and learn how to handle feedback and corrections.',
          ],
        },
        {
          number: '04',
          title: 'Consistency & Activeness',
          points: [
            'Treat HIRAYA as a real community — stay consistent with your streams and commitments.',
            'Stay active in streams, group chats, and events.',
          ],
        },
        {
          number: '05',
          title: 'No Unauthorized Changes',
          points: [
            'Maintain your official HIRAYA badge, avatar frame, and verified profile integrity.',
            'Coordinate official role or tag updates with leadership.',
          ],
        },
        {
          number: '06',
          title: 'Relationship Rule',
          points: [
            'Do not enter a relationship if you cannot handle it properly.',
            'No drama, jealousy, or arguments that could affect the community.',
          ],
        },
        {
          number: '07',
          title: 'Loyalty',
          points: [
            'Be transparent and respectful with host schedules and community commitments.',
            'Respect the HIRAYA community you belong to.',
          ],
        },
      ],
    },
    violations: {
      eyebrow: 'Disciplinary Policy',
      heading: 'Violations & Penalties',
      subtitle:
        'Progressive disciplinary measures applied for breaches of HIRAYA Community Rules & Guidelines.',
      readRules: 'Read Rules (01–07)',
      viewPoster: 'View Official Poster',
      posterTitle: 'HIRAYA Official Rules & Violations',
      posterSubtitle: 'Live · Connect · Shine',
      tiers: [
        { offense: '1st Offense', penalty: 'Warning', tone: 'warning' },
        { offense: '2nd Offense', penalty: 'Suspension', tone: 'suspension' },
        { offense: '3rd Offense', penalty: 'Removal from HIRAYA', tone: 'removal' },
      ],
      calloutTitle: 'HIRAYA · Live · Connect · Shine',
      calloutBody:
        'Need clarification on any rule or concern? Speak directly with the Owner or Admins in accordance with Rule 02.',
      contactLeadership: 'Contact Leadership',
    },
    modals: {
      close: 'Close',
      roleOverview: 'Role Overview',
      roleLabel: 'Role',
      specialtyLabel: 'Specialty',
      bigoIdLabel: 'HIRAYA ID',
      copied: 'Copied!',
      clickToEnlarge: 'Click photo to enlarge',
      developerHeader: 'Website Developer',
      developerCreator: 'Website Creator',
      developerRoleTitle: 'Full-Stack Web Developer & UI Designer',
      developerBio:
        'Designed and engineered HIRAYA — Live · Connect · Shine, a Filipino social livestreaming platform powered by Firebase, LiveKit, Cloudinary, and PayMongo.',
      developerSkillsHeading: 'Platform Architecture',
      developerSkills: [
        {
          title: 'Live Audio & Video',
          detail: 'LiveKit WebRTC, Multi-Guest, 12-Seat Voice & Video Rooms',
        },
        {
          title: 'Economy & GCash',
          detail: 'PayMongo GCash Checkout, Virtual Gifts & PK Battles',
        },
        {
          title: 'Cloud Backend',
          detail: 'Firebase Auth, Cloud Firestore & Realtime Presence',
        },
        {
          title: 'AI Safety & Media',
          detail: 'Gemini Moderation & Cloudinary Adaptive Media Delivery',
        },
      ],
    },
    footer: {
      tagline: 'HIRAYA · Live · Connect · Shine · Your World. Your Stage.',
      backToTop: 'Back to Top',
      visitsLabel: 'Platform Visits',
      visitsLoading: '...',
    },
    memberText: {
      'member-owner-1': {
        specialty: 'Platform Owner & Official Host',
        bio: 'Platform Owner and Official Creator Host of HIRAYA.',
      },
      'member-headfounder-yuri': {
        specialty: 'Head Founder & Official Host',
        bio: 'Head Founder and Official Creator Host of HIRAYA.',
      },
      'member-founder-ken': {
        specialty: 'HIRAYA Community Founder',
        bio: 'Founder of HIRAYA Community.',
      },
      'member-manager-master': {
        specialty: 'HIRAYA Talent Manager',
        bio: 'Official Manager coordinating PK battles and creator operations for HIRAYA.',
      },
      'member-admin-gaizer': {
        specialty: 'Head Admin & Official Host',
        bio: 'Head Admin and Official Creator Host of HIRAYA.',
      },
      'member-admin-zai': {
        specialty: 'HIRAYA Community Admin',
        bio: 'Official Community Admin of HIRAYA.',
      },
      'member-editor-kazuto': {
        specialty: 'Creative & Visual Designer',
        bio: 'Official Creative Editor crafting custom overlays, banners, and avatars for HIRAYA.',
      },
      'member-host-mac': {
        specialty: 'Official HIRAYA Host',
        bio: 'Official Live Creator & Host of HIRAYA.',
      },
      'member-host-henyo': {
        specialty: 'Official HIRAYA Host',
        bio: 'Official Live Creator & Host of HIRAYA.',
      },
    },
    roleLabels: {
      Owner: 'Owner',
      'Head Founder': 'Head Founder',
      Founder: 'Founder',
      Manager: 'Manager',
      'Head Admin': 'Head Admin',
      Admin: 'Admin',
      Editor: 'Editor',
      'Bigo Host': 'Official Host',
    },
  },
  tl: {
    nav: {
      roster: 'Mga Lider at Host',
      live: 'Live',
      members: 'Members',
      hub: 'Community Hub',
      media: 'Community',
      chat: 'Group Chat',
      messages: 'Mensahe',
      attendance: 'Daily Attendance',
      quota: 'Quota Policy',
      rules: 'Batas at Gabay',
      violations: 'Paglabag',
      developer: 'Developer',
      languageLabel: 'Pumili ng wika',
    },
    search: {
      placeholder:
        'Maghanap ng creators, live hosts, members, Bigo / HIRAYA ID, rooms, o batas...',
      noMatches: 'Walang nahanap na member, role, policy, batas, o room.',
      openAction: 'Buksan',
      clearLabel: 'I-clear ang search',
    },
    roster: {
      allLabel: 'Lahat',
      showingCount: (displayed, total) => `Ipinapakita ang ${displayed} sa ${total} na roles`,
      kicker: 'Opisyal na HIRAYA Community',
      description:
        'Your World. Your Stage. Live · Connect · Shine.',
      heroCta: 'Kilalanin ang HIRAYA',
      ownerHeading: 'Platform Owner',
      viewProfile: 'Tingnan ang Profile',
      leadershipEyebrow: 'Mga Lider at Creators',
      rolesHeading: 'Mga Opisyal na Role sa HIRAYA',
      rolesSubheading:
        'I-click ang larawan para palakihin, kopyahin ang HIRAYA ID, o buksan ang card para sa buong detalye.',
      viewDetails: 'Tingnan ang Detalye',
      noRoleHolders: 'Walang nahanap na may hawak ng role',
      showAllRoles: 'Ipakita Lahat ng Roles',
      bigoIdLabel: 'HIRAYA ID:',
      copiedLabel: 'Nakopya!',
      copyTitle: 'I-click para kopyahin ang HIRAYA ID',
    },
    rulesPreview: {
      heading: 'Mga Batas ng Komunidad',
      subtitle: 'Panatilihin nating nagkakaisa at may respeto ang buong HIRAYA.',
      viewAllCta: 'Tingnan Lahat ng Batas',
      pillars: [
        { title: 'Laging Magrespeto', target: 'rules' },
        { title: 'Walang Drama', target: 'rules' },
        { title: 'Community Hub', target: 'hub' },
        { title: 'Maging Tapat', target: 'rules' },
        { title: 'Suportahan ang Isa’t Isa', target: 'rules' },
      ],
    },
    membersPage: {
      eyebrow: 'Opisyal na Direktoryo ng HIRAYA',
      heading: 'Mga Miyembro ng Komunidad',
      subtitle:
        'Lahat ng opisyal na miyembro at creator ng HIRAYA kasama ang kanilang avatar at rank. I-tap ang avatar para palakihin.',
      totalBadge: (count) => `${count} Members`,
      ownerBadge: 'Owner',
      adminBadge: 'Admin',
      memberBadge: 'Member',
      combatPointsLabel: 'activity points:',
      filterPlaceholder: 'Maghanap ng member name, username, o ID...',
      clearFilter: 'I-reset',
      showingCount: (displayed, total) => `Ipinapakita ang ${displayed} sa ${total} na members`,
      noMatches: 'Walang nahanap na member sa filter na ito.',
    },
    attendance: {
      eyebrow: 'Opisyal na Iskedyul at Patakaran sa Avatar',
      heading: 'Daily Attendance',
      intro:
        'Oras ng araw-araw na attendance at lingguhang patakaran sa avatar para sa lahat ng miyembro at host ng HIRAYA.',
      scheduleTitle: 'Oras ng Daily Attendance',
      scheduleTime: '7:00 PM – 8:00 PM',
      scheduleBadge: 'Araw-Araw · Daily Check-In',
      scheduleNote:
        'Lahat ng miyembro at host ng HIRAYA ay nagche-check-in para sa daily attendance mula 7:00 PM hanggang 8:00 PM.',
      weekdayDays: 'Monday – Friday',
      weekdayBadge: 'Ipinapatupad',
      weekdayTitle: 'Opisyal na HIRAYA Frame',
      weekdayDesc:
        'Mula Monday hanggang Friday, gumagamit ng opisyal na HIRAYA frame/avatar ang mga opisyal na host sa oras ng attendance.',
      weekendDays: 'Saturday – Sunday',
      weekendBadge: 'Malayang Araw ng Avatar',
      weekendTitle: 'Pwedeng Mag-Avatar ng Kahit Ano',
      weekendDesc:
        'Tuwing Saturday at Sunday, malayang makakapili ng kahit anong avatar habang dala pa rin ang respeto at pagkakaisa ng HIRAYA.',
      weekStripHeading: 'Lingguhang Iskedyul ng Avatar',
      weekDays: [
        { short: 'LUN / MON', label: 'Monday', mode: 'family' },
        { short: 'MAR / TUE', label: 'Tuesday', mode: 'family' },
        { short: 'MIY / WED', label: 'Wednesday', mode: 'family' },
        { short: 'HUW / THU', label: 'Thursday', mode: 'family' },
        { short: 'BIY / FRI', label: 'Friday', mode: 'family' },
        { short: 'SAB / SAT', label: 'Saturday', mode: 'free' },
        { short: 'LIN / SUN', label: 'Sunday', mode: 'free' },
      ],
      familyBadgeShort: 'Opisyal na Frame',
      freeBadgeShort: 'Kahit Anong Avatar',
      ctaRules: 'Basahin ang Batas (01–07)',
      ctaQuota: 'Quota Policy',
    },
    quota: {
      eyebrow: 'Anunsyo Para sa Lahat ng Official Hosts',
      heading: 'HIRAYA Quota Policy',
      intro:
        'Pakiusap, seryosohin ang inyong mga PK at Quota. Hindi sa lahat ng oras ay may sasalo sa mga PK na hindi ninyo nasipot. May kanya-kanya tayong responsibilidad, kaya gawin natin ang ating parte.',
      viewPoster: 'Tingnan ang Opisyal na Poster',
      posterTitle: 'Anunsyo ng HIRAYA Quota Policy',
      posterSubtitle: 'Opisyal na Policy Poster ng mga Creator at Host',
      requirementsTitle: 'Mga Kailangan ng Host',
      points: [
        'Maging aktibo at siguraduhing makumpleto ang required na live activity.',
        'Siguraduhing makadalo sa mga naka-assign na PK sa iyo.',
        'Tiyaking maayos at stable ang iyong internet connection.',
        'Makisama at sumunod sa mga napagkasunduang PK. Huwag maging iresponsable kapag turno mo na.',
      ],
      reminderTitle: 'Kaunting Paalala sa Lahat',
      reminders: [
        'Hindi ninyo alam kung gaano kahirap at nakaka-stress ang ginagawa ng manager para lang ma-arrange at maayos ang mga PK ninyo. Hindi makatarungan na pinaghihirapan ng manager ayusin ang lahat tapos hindi sisipot ang ibang hosts.',
        'Unawain ninyo na ang hindi pagsipot ay hindi lang kayo ang naaapektuhan; naaapektuhan din ang manager at ang buong team.',
        'Isabuhay natin ang Responsibilidad, Kooperasyon, at Paggalang sa pagod ng bawat isa.',
      ],
      footerNote: 'Maging Aktibo · Maging Responsable · Live · Connect · Shine on HIRAYA',
    },
    rules: {
      eyebrow: 'Pangkalahatang Batas (Para sa Lahat ng Members at Hosts)',
      heading: 'Mga Opisyal na Batas at Gabay',
      subtitle: 'HIRAYA · Live · Connect · Shine',
      viewHub: 'Community Hub',
      viewViolations: 'Tingnan ang Paglabag',
      viewPoster: 'Tingnan ang Opisyal na Poster',
      posterTitle: 'Opisyal na Batas at Gabay ng HIRAYA',
      posterSubtitle: 'Pagkakaisa · Katapatan · Paggalang',
      items: [
        {
          number: '01',
          title: 'Paggalang (Respect)',
          points: [
            'Igalang ang lahat — owner, admins, hosts, at members.',
            'Bawal ang kawalan ng respeto, paninira sa likod, o pagdadala ng drama sa loob ng HIRAYA.',
          ],
        },
        {
          number: '02',
          title: 'Maging Bukas (Komunikasyon ang Susi)',
          points: [
            'Kung may problema, makipag-usap nang direkta sa owner o admin.',
            'Huwag kimkimin ang sama ng loob o magkalat ng negatibo sa iba.',
          ],
        },
        {
          number: '03',
          title: 'Bawal ang Pagiging Balat-Sibuyas / Drama',
          points: [
            'Huwag agad magtampo o ma-offend sa maliliit na bagay.',
            'Maging mature at matutong tumanggap ng puna at pagtatama.',
          ],
        },
        {
          number: '04',
          title: 'Pagiging Consistent at Aktibo',
          points: [
            'Ituring na totoong komunidad ang HIRAYA — manatiling consistent sa streams at events.',
            'Manatiling aktibo sa streams, group chats, at mga event.',
          ],
        },
        {
          number: '05',
          title: 'Panatilihin ang Profile Integrity',
          points: [
            'Panatilihin ang iyong opisyal na HIRAYA badge at verified profile integrity.',
            'Makipag-ugnayan sa admins para sa opisyal na role updates.',
          ],
        },
        {
          number: '06',
          title: 'Batas sa Relasyon',
          points: [
            'Huwag pumasok sa relasyon kung hindi ito kayang dalhin nang maayos.',
            'Walang drama, selosan, o away na makakaapekto sa komunidad.',
          ],
        },
        {
          number: '07',
          title: 'Katapatan (Loyalty)',
          points: [
            'Maging tapat at marespeto sa iskedyul ng mga host at komunidad.',
            'Igalang ang HIRAYA community na kinabibilangan mo.',
          ],
        },
      ],
    },
    violations: {
      eyebrow: 'Patakaran sa Disiplina',
      heading: 'Mga Paglabag at Parusa',
      subtitle:
        'Mga hakbang na ipinapataw para sa sinumang lumabag sa Mga Batas at Gabay ng HIRAYA.',
      readRules: 'Basahin ang Batas (01–07)',
      viewPoster: 'Tingnan ang Opisyal na Poster',
      posterTitle: 'Opisyal na Batas at Paglabag ng HIRAYA',
      posterSubtitle: 'Pagkakaisa · Katapatan · Paggalang',
      tiers: [
        { offense: 'Unang Paglabag (1st Offense)', penalty: 'Babala (Warning)', tone: 'warning' },
        {
          offense: 'Ikalawang Paglabag (2nd Offense)',
          penalty: 'Suspensyon (Suspension)',
          tone: 'suspension',
        },
        {
          offense: 'Ikatlong Paglabag (3rd Offense)',
          penalty: 'Pagkakatanggal sa HIRAYA (Removal)',
          tone: 'removal',
        },
      ],
      calloutTitle: 'HIRAYA · Live · Connect · Shine',
      calloutBody:
        'May katanungan o nais linawin tungkol sa anumang batas? Direktang makipag-usap sa Owner o Admins alinsunod sa Batas 02.',
      contactLeadership: 'Makipag-ugnayan sa mga Lider',
    },
    modals: {
      close: 'Isara',
      roleOverview: 'Tungkol sa Role',
      roleLabel: 'Role',
      specialtyLabel: 'Espesyalisasyon',
      bigoIdLabel: 'HIRAYA ID',
      copied: 'Nakopya!',
      clickToEnlarge: 'I-click ang larawan para palakihin',
      developerHeader: 'Developer ng Website',
      developerCreator: 'Gumawa ng Website',
      developerRoleTitle: 'Full-Stack Web Developer & UI Designer',
      developerBio:
        'Nagdisenyo at bumuo ng HIRAYA — Live · Connect · Shine, isang Filipino social livestreaming platform na pinapagana ng Firebase, LiveKit, Cloudinary, at PayMongo.',
      developerSkillsHeading: 'Platform Architecture',
      developerSkills: [
        {
          title: 'Live Audio & Video',
          detail: 'LiveKit WebRTC, Multi-Guest, 12-Seat Voice & Video Rooms',
        },
        {
          title: 'Economy & GCash',
          detail: 'PayMongo GCash Checkout, Virtual Gifts at PK Battles',
        },
        {
          title: 'Cloud Backend',
          detail: 'Firebase Auth, Cloud Firestore at Realtime Presence',
        },
        {
          title: 'AI Safety & Media',
          detail: 'Gemini Moderation at Cloudinary Adaptive Media',
        },
      ],
    },
    footer: {
      tagline: 'HIRAYA · Live · Connect · Shine · Your World. Your Stage.',
      backToTop: 'Bumalik sa Itaas',
      visitsLabel: 'Bilang ng Bisita',
      visitsLoading: '...',
    },
    memberText: {
      'member-owner-1': {
        specialty: 'Platform Owner at Official Host',
        bio: 'Platform Owner at opisyal na Creator Host ng HIRAYA.',
      },
      'member-headfounder-yuri': {
        specialty: 'Head Founder at Official Host',
        bio: 'Head Founder at opisyal na Creator Host ng HIRAYA.',
      },
      'member-founder-ken': {
        specialty: 'HIRAYA Community Founder',
        bio: 'Founder ng HIRAYA Community.',
      },
      'member-manager-master': {
        specialty: 'HIRAYA Talent Manager',
        bio: 'Opisyal na Manager na nag-aayos ng mga PK schedule at operasyon ng hosts sa HIRAYA.',
      },
      'member-admin-gaizer': {
        specialty: 'Head Admin at Official Host',
        bio: 'Head Admin at opisyal na Creator Host ng HIRAYA.',
      },
      'member-admin-zai': {
        specialty: 'HIRAYA Community Admin',
        bio: 'Opisyal na Community Admin ng HIRAYA.',
      },
      'member-editor-kazuto': {
        specialty: 'Creative at Visual Designer',
        bio: 'Opisyal na Creative Editor na gumagawa ng mga overlay, banner, at avatar para sa HIRAYA.',
      },
      'member-host-mac': {
        specialty: 'Opisyal na HIRAYA Host',
        bio: 'Opisyal na Live Creator at Host ng HIRAYA.',
      },
      'member-host-henyo': {
        specialty: 'Opisyal na HIRAYA Host',
        bio: 'Opisyal na Live Creator at Host ng HIRAYA.',
      },
    },
    roleLabels: {
      Owner: 'Owner',
      'Head Founder': 'Head Founder',
      Founder: 'Founder',
      Manager: 'Manager',
      'Head Admin': 'Head Admin',
      Admin: 'Admin',
      Editor: 'Editor',
      'Bigo Host': 'Official Host',
    },
  },
};
