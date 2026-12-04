import { type RouteRecordRaw } from 'vue-router';
import type { PermissionRequirement } from '@/composables/scopePermissions';

declare module 'vue-router' {
  interface RouteMeta {
    auth?: boolean;
    /** Needed to open an event page; EventManagementLayout redirects without it. */
    eventPermission?: PermissionRequirement<'event'>;
  }
}

// Public pages are children of `/`; every other top-level path is private and
// must fall under `NON_INDEXED_PATHS`. The backend links to routes through
// `webRoutes` (both in `@camp-registration/common/routes`);
// `webRoutes.vitest.spec.ts` fails when either drifts from this file.
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/EventLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/pages/LandingPage.vue'),
      },
      {
        // Maintain support for legacy links
        path: 'camps/:pathMatch(.*)*',
        redirect: (to) => ({
          path: ['/events', ...(to.params.pathMatch ?? [])].join('/'),
        }),
      },
      {
        path: 'events',
        children: [
          {
            path: '',
            name: 'events',
            component: () =>
              import('@/pages/listedEvents/EventsListedPage.vue'),
          },
          {
            path: ':eventId',
            name: 'event',
            component: () => import('@/pages/listedEvents/EventPage.vue'),
          },
          // A permanent address for the Art. 13 information, so the
          // confirmation mail can link to it and a registrant can come back to
          // it after submitting.
          {
            path: ':eventId/privacy',
            name: 'event.privacy',
            component: () =>
              import('@/pages/listedEvents/EventPrivacyPage.vue'),
            props: true,
          },
          {
            path: ':eventId/program',
            name: 'event.program',
            component: () =>
              import('@/pages/listedEvents/EventProgramPage.vue'),
            props: true,
          },
        ],
      },
      {
        path: 'imprint',
        name: 'imprint',
        component: () => import('@/pages/legal/LegalPage.vue'),
        props: { type: 'IMPRINT' },
      },
      {
        path: 'privacy-policy',
        name: 'privacy-policy',
        component: () => import('@/pages/legal/LegalPage.vue'),
        props: { type: 'PRIVACY_POLICY' },
      },
      {
        path: 'contact',
        name: 'contact',
        component: () => import('@/pages/ContactPage.vue'),
      },
    ],
  },
  {
    path: '/setup',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'setup',
        path: '',
        component: () => import('@/pages/auth/SetupPage.vue'),
      },
    ],
  },
  {
    path: '/login',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'login',
        path: '',
        component: () => import('@/pages/auth/LoginPage.vue'),
      },
    ],
  },
  {
    path: '/register',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'register',
        path: '/register',
        component: () => import('@/pages/auth/RegisterPage.vue'),
      },
    ],
  },
  {
    path: '/forgot-password',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'forgot-password',
        path: '',
        component: () => import('@/pages/auth/ForgotPasswordPage.vue'),
      },
    ],
  },
  {
    path: '/reset-password',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'reset-password',
        path: '',
        component: () => import('@/pages/auth/ResetPasswordPage.vue'),
      },
    ],
  },
  {
    path: '/verify-email',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'verify-email',
        path: '',
        component: () => import('@/pages/auth/VerifyEmailPage.vue'),
      },
    ],
  },
  {
    path: '/verify-otp',
    component: () => import('@/layouts/AuthenticationLayout.vue'),
    children: [
      {
        name: 'verify-otp',
        path: '',
        component: () => import('@/pages/auth/VerifyOtpPage.vue'),
      },
    ],
  },
  {
    path: '/management',
    component: () => import('@/layouts/EventManagementLayout.vue'),
    meta: {
      auth: true,
    },
    children: [
      {
        path: '',
        redirect: { name: 'management.events' },
      },
      // CAUTION: This route needs to stay in sync with the backend metadata injector for SEO and link previews
      {
        path: 'events',
        children: [
          {
            path: '',
            component: () =>
              import('@/pages/event/EventManagementIndexPage.vue'),
            name: 'management.events',
          },
          {
            path: ':eventId',
            name: 'management.event',
            redirect: {
              name: 'management.event.dashboard',
            },
            children: [
              {
                path: 'dashboard',
                name: 'management.event.dashboard',
                meta: { eventPermission: 'event.view' },
                component: () => import('@/pages/event/EventDashboardPage.vue'),
              },
              {
                path: 'participants',
                name: 'management.event.participants',
                meta: { eventPermission: 'event.registrations.view' },
                component: () => import('@/pages/event/RegistrationsPage.vue'),
              },
              {
                path: 'contact',
                name: 'management.event.contact',
                meta: {
                  eventPermission: {
                    any: ['event.messages.create', 'event.messages.view'],
                  },
                },
                component: () => import('@/pages/event/ContactPage.vue'),
              },
              {
                path: 'program-planner',
                name: 'management.event.program-planner',
                meta: { eventPermission: 'event.program_items.view' },
                component: () => import('@/pages/event/ProgramPlannerPage.vue'),
              },
              {
                path: 'room-planner',
                name: 'management.event.room-planner',
                meta: { eventPermission: 'event.rooms.view' },
                component: () => import('@/pages/event/RoomPlannerPage.vue'),
              },
              {
                path: 'tasks',
                name: 'management.event.tasks',
                meta: { eventPermission: 'event.tasks.view' },
                component: () => import('@/pages/event/TasksPage.vue'),
              },
              {
                path: 'chore-planner',
                name: 'management.event.chore-planner',
                meta: { eventPermission: 'event.chore_assignments.view' },
                component: () => import('@/pages/event/ChorePlannerPage.vue'),
              },
              {
                path: 'finances',
                name: 'management.event.finances',
                meta: {
                  eventPermission: {
                    any: [
                      'event.expenses.create',
                      'event.expenses.view',
                      'event.payments.view',
                    ],
                  },
                },
                component: () => import('@/pages/event/FinancesPage.vue'),
              },
              {
                path: 'settings',
                children: [
                  {
                    path: '',
                    name: 'management.event.settings',
                    component: () =>
                      import('@/pages/event/settings/SettingsPage.vue'),
                  },
                  {
                    path: 'access',
                    name: 'management.event.settings.access',
                    meta: { eventPermission: 'event.managers.view' },
                    component: () =>
                      import('@/pages/event/settings/AccessPage.vue'),
                  },
                  {
                    path: 'edit',
                    name: 'management.event.settings.edit',
                    meta: { eventPermission: 'event.edit' },
                    component: () =>
                      import('@/pages/event/settings/EventEditPage.vue'),
                  },
                  {
                    path: 'emails',
                    name: 'management.event.settings.emails',
                    meta: { eventPermission: 'event.message_templates.view' },
                    component: () =>
                      import('@/pages/event/settings/MessageTemplateEditPage.vue'),
                  },
                  {
                    path: 'files',
                    name: 'management.event.settings.files',
                    meta: { eventPermission: 'event.files.view' },
                    component: () =>
                      import('@/pages/event/settings/FileSettingsPage.vue'),
                  },
                  {
                    path: 'form',
                    name: 'management.event.settings.form',
                    meta: {
                      eventPermission: {
                        all: ['event.edit', 'event.files.view'],
                      },
                    },
                    component: () =>
                      import('@/pages/event/settings/FormEditPage.vue'),
                  },
                  {
                    path: 'navigation',
                    name: 'management.event.settings.navigation',
                    meta: { eventPermission: 'event.edit' },
                    component: () =>
                      import('@/pages/event/settings/NavigationSettingsPage.vue'),
                  },
                  {
                    path: 'privacy',
                    name: 'management.event.settings.privacy',
                    meta: { eventPermission: 'event.edit' },
                    component: () =>
                      import('@/pages/event/settings/EventPrivacyPage.vue'),
                  },
                  {
                    path: 'data',
                    name: 'management.event.settings.data',
                    meta: {
                      eventPermission: {
                        any: ['event.registrations.delete', 'event.delete'],
                      },
                    },
                    component: () =>
                      import('@/pages/event/settings/DataSettingsPage.vue'),
                  },
                  {
                    path: 'audit',
                    name: 'management.event.settings.audit',
                    meta: { eventPermission: 'event.audit.view' },
                    component: () =>
                      import('@/pages/event/settings/AuditLogPage.vue'),
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '/management/organizations',
    component: () => import('@/layouts/OrganizationLayout.vue'),
    meta: {
      auth: true,
    },
    children: [
      {
        path: '',
        name: 'management.organizations',
        component: () =>
          import('@/pages/organization/OrganizationIndexPage.vue'),
      },
      {
        path: ':organizationId',
        name: 'management.organization',
        redirect: { name: 'management.organization.dashboard' },
        children: [
          {
            path: 'dashboard',
            name: 'management.organization.dashboard',
            component: () =>
              import('@/pages/organization/OrganizationDashboardPage.vue'),
          },
          {
            path: 'events',
            name: 'management.organization.events',
            component: () =>
              import('@/pages/organization/OrganizationEventsPage.vue'),
          },
          {
            path: 'newsletters',
            name: 'management.organization.newsletters',
            component: () =>
              import('@/pages/organization/OrganizationNewslettersPage.vue'),
          },
          {
            path: 'members',
            name: 'management.organization.members',
            component: () =>
              import('@/pages/organization/OrganizationMembersPage.vue'),
          },
          {
            path: 'privacy',
            name: 'management.organization.privacy',
            component: () =>
              import('@/pages/organization/OrganizationPrivacyPage.vue'),
          },
          {
            path: 'settings',
            name: 'management.organization.settings',
            component: () =>
              import('@/pages/organization/OrganizationSettingsPage.vue'),
          },
        ],
      },
    ],
  },
  {
    path: '/management/newsletters',
    component: () => import('@/layouts/NewsletterLayout.vue'),
    meta: {
      auth: true,
    },
    children: [
      {
        path: '',
        name: 'management.newsletters',
        component: () => import('@/pages/newsletter/NewsletterIndexPage.vue'),
      },
      {
        path: ':newsletterId',
        name: 'management.newsletter',
        component: () => import('@/pages/newsletter/NewsletterPage.vue'),
      },
    ],
  },
  {
    path: '/administration',
    component: () => import('@/layouts/AdministrationLayout.vue'),
    meta: {
      auth: true,
    },
    children: [
      {
        path: '',
        name: 'administration',
        component: () =>
          import('@/pages/administration/AdministrationDashboardPage.vue'),
      },
      {
        path: 'organizations',
        name: 'administration.organizations',
        component: () =>
          import('@/pages/administration/OrganizationAdminPage.vue'),
      },
      {
        path: 'events',
        name: 'administration.events',
        component: () => import('@/pages/administration/EventAdminPage.vue'),
      },
      {
        path: 'newsletters',
        name: 'administration.newsletters',
        component: () =>
          import('@/pages/administration/NewsletterAdminPage.vue'),
      },
      {
        path: 'users',
        name: 'administration.users',
        component: () => import('@/pages/administration/UserAdminPage.vue'),
      },
      {
        path: 'queues',
        name: 'administration.queues',
        component: () => import('@/pages/administration/QueueAdminPage.vue'),
      },
      {
        path: 'access',
        name: 'administration.access',
        component: () =>
          import('@/pages/administration/AdminAccessAdminPage.vue'),
      },
      {
        path: 'legal',
        name: 'administration.legal',
        component: () =>
          import('@/pages/administration/LegalSettingsAdminPage.vue'),
      },
    ],
  },
  {
    path: '/settings',
    name: 'settings',
    redirect: { name: 'settings.profile' },
    component: () => import('@/layouts/AccountSettingsLayout.vue'),
    meta: {
      auth: true,
    },
    children: [
      {
        name: 'settings.profile',
        path: 'profile',
        component: () => import('@/pages/settings/ProfileSettingsPage.vue'),
      },
      {
        name: 'settings.security',
        path: 'security',
        component: () => import('@/pages/settings/SecuritySettingsPage.vue'),
      },
      {
        name: 'settings.account',
        path: 'account',
        component: () => import('@/pages/settings/AccountSettingsPage.vue'),
      },
    ],
  },
  {
    path: '/newsletters/confirm/:token',
    component: () => import('@/layouts/PublicLayout.vue'),
    children: [
      {
        path: '',
        name: 'newsletter.confirm',
        component: () => import('@/pages/newsletter/NewsletterConfirmPage.vue'),
      },
    ],
  },
  {
    path: '/newsletters/unsubscribe/:token',
    component: () => import('@/layouts/PublicLayout.vue'),
    children: [
      {
        path: '',
        name: 'newsletter.unsubscribe',
        component: () =>
          import('@/pages/newsletter/NewsletterUnsubscribePage.vue'),
      },
    ],
  },
  {
    path: '/print',
    component: () => import('@/layouts/PrintLayout.vue'),
    children: [
      {
        path: 'tables',
        name: 'print.tables',
        component: () => import('@/pages/print/PrintTablesPage.vue'),
      },
      {
        path: 'calendar',
        name: 'print.calendar',
        component: () => import('@/pages/print/PrintCalendarPage.vue'),
      },
      {
        path: 'chores',
        name: 'print.chores',
        component: () => import('@/pages/print/PrintChoreRosterPage.vue'),
      },
      {
        path: 'payout-slip',
        name: 'print.payout-slip',
        component: () => import('@/pages/print/PrintPayoutSlipPage.vue'),
      },
    ],
  },
  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFoundPage.vue'),
  },
];

export default routes;
