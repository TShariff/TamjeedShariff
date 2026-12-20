export interface Page {
  index: number;
  name: string;
  route: string;
  /** an interactive page (not a markdown file) */
  app?: boolean;
}

export const pages: Page[] = [
  { index: 0, name: 'overview.md', route: '/overview' },
  { index: 1, name: 'skills.md', route: '/skills' },
  { index: 2, name: 'experience.md', route: '/experience' },
  { index: 3, name: 'education.md', route: '/education' },
  { index: 4, name: 'projects.md', route: '/projects' },
  { index: 5, name: 'certificates.md', route: '/certificates' },
  { index: 6, name: 'accomplishments.md', route: '/accomplishments' },
  { index: 7, name: 'contact.md', route: '/contact' },
  { index: 8, name: 'sparrow-planner.app', route: '/sparrow-planner', app: true },
];
