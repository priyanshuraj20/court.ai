export interface DemoAccount {
  role: string;
  email: string;
  password: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'Super Admin',
    email: 'superadmin@courtai.local',
    password: 'ChangeMe@12345',
  },
  {
    role: 'Court Admin',
    email: 'courtadmin@courtai.local',
    password: 'ChangeMe@12345',
  },
  {
    role: 'Judge',
    email: 'judge@courtai.local',
    password: 'ChangeMe@12345',
  },
  {
    role: 'Court Staff',
    email: 'staff@courtai.local',
    password: 'ChangeMe@12345',
  },
  {
    role: 'Lawyer',
    email: 'lawyer@courtai.local',
    password: 'ChangeMe@12345',
  },
  {
    role: 'Citizen',
    email: 'citizen@courtai.local',
    password: 'ChangeMe@12345',
  },
];
