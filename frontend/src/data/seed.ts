import type { WorkspaceData } from '../types/workspace'

export function createSeedWorkspace(): WorkspaceData {
  return {
    version: 1,
    activeBoardId: 'board-website-launch',
    boards: [
      {
        id: 'board-website-launch',
        name: 'Website Launch',
        lists: [
          {
            id: 'list-todo',
            name: 'To Do',
            status: 'todo',
            cards: [
              {
                id: 'card-review-mobile-nav',
                title: 'Review mobile navigation',
                description:
                  'Verify drawer layout, touch targets, and active link contrast on 375px screens.',
                priority: 'medium',
              },
            ],
          },
          {
            id: 'list-in-progress',
            name: 'In Progress',
            status: 'in_progress',
            cards: [
              {
                id: 'card-build-pricing',
                title: 'Build pricing section',
                description:
                  'Add monthly and annual billing tiers with clear plan comparison notes.',
                priority: 'high',
              },
              {
                id: 'card-connect-contact',
                title: 'Connect contact form',
                description:
                  'Verify submissions reach the inbox and display confirmation feedback.',
                priority: 'high',
              },
            ],
          },
          {
            id: 'list-done',
            name: 'Done',
            status: 'done',
            cards: [
              {
                id: 'card-approve-copy',
                title: 'Approve homepage copy',
                description:
                  'Headline, hero subtext, and primary call-to-action wording signed off.',
                priority: 'low',
              },
            ],
          },
        ],
      },
    ],
  }
}
