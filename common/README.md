# Inscriva Common

`@inscriva/common` — shared code used by both the
[frontend](../frontend) and the [backend](../backend). It contains the TypeScript
types, entities, form definitions (including the custom SurveyJS questions), and
the RBAC permission definitions.

> This package **must be built before** the backend or frontend, as both depend on
> its compiled output.

## Exports

The package exposes one entry point per area (see the `exports` field in
`package.json`):

| Entry point                    | Contents                                                         |
| ------------------------------ | ---------------------------------------------------------------- |
| `@inscriva/common/entities`    | Shared entity types                                              |
| `@inscriva/common/form`        | Form definitions, custom questions, variables, and functions     |
| `@inscriva/common/permissions` | RBAC roles, permissions, and scopes (event, newsletter, org)     |
| `@inscriva/common/privacy`     | Privacy notice catalogue, composition, and retention periods     |
| `@inscriva/common/realtime`    | Live-update (SSE) resources and their view permissions           |
| `@inscriva/common/routes`      | Named frontend routes shared with the backend (`webRoutes`)      |
| `@inscriva/common/captcha`     | Captcha actions and client configuration                         |
| `@inscriva/common/settings`    | Shared settings definitions                                      |
| `@inscriva/common/locales`     | Supported locales                                                |
| `@inscriva/common/utils`       | Shared helpers (dates, money, translations, per-group values, …) |

## Form

### Custom Questions

#### Address

The address question groups all address related information into a single object.

#### Country

The country question is a drop down including all allowed countries for an event.

#### Date of Birth

The date of birth question accepts a date that is within the given minimum and maximum age of event participants.
The limits are applied relative to the first and last day of the event.

#### Role

The role question is a dropdown to choose the role of the user who registers.
By default, there are two roles: Participant and Counselor.
Additional items can be added in the form editor.
To change the name of a default item, create a new item with the same value as the default key.

### Fields

The name for a field (not the title) must be a unique name. Multiple words can be separated for improved readability.
The name should be only lowercase letters.

The editor provides some special fields

#### Options

Many features and internal functionality rely on registration data.
In order to allow customizable fields while still providing the required data to all functions, you can set the
event data type (`eventDataType`) for each field.
The value can be set by the specified field types or by an expression.

| Name           | EventDataType  | Field                                                        | Default     | Required          | Alternative | Description                                                         |
| -------------- | -------------- | ------------------------------------------------------------ | ----------- | ----------------- | ----------- | ------------------------------------------------------------------- |
| Address        | address        | addressQuestion                                              |             | If international  | country     | The address of the person                                           |
| Country        | country        | dropdown \| country                                          |             | If international  | address     | The country of the person                                           |
| City           | city           | text                                                         |             | No                | address     | The city of the address                                             |
| Date of Birth  | date_of_birth  | date_of_birth \| text + date                                 |             | If age restricted |             | The date of birth of the person                                     |
| E-mail         | email          | text + email                                                 |             | Yes               |             | The primary email of the person                                     |
| First Name     | first_name     | text                                                         |             | Yes               |             | The persons first name                                              |
| Gender         | gender         | dropdown \| radiogroup \| buttongroup                        |             | For room planner  |             | The persons gender                                                  |
| Last Name      | last_name      | text                                                         |             | Yes               |             | The persons family name                                             |
| Payment Amount | payment_amount | expression \| calculatedvalue \| boolean \| choice questions |             | No                |             | An amount the registration owes (see [pricing](../docs/pricing.md)) |
| Phone          | phone          | text + tel \| text                                           |             | No                |             | The phone number of the person                                      |
| Role           | role           | dropdown \| role                                             | participant | No                |             | The role of the person                                              |
| Street         | street         | text                                                         |             | No                | address     | The street of the address                                           |
| Zip Code       | zip_code       | text                                                         |             | No                | address     | The zip code of the address                                         |

#### Variables

Event data can be accessed in the title, description or in expressions of each element.
If the element contains translations, the translation for the current user locale is returned.
Per-group values are resolved for the country group the registrant chose before the form started.

| Name                    | Translated | Per group | Description                                                     |
| ----------------------- | :--------: | :-------: | --------------------------------------------------------------- |
| event.name              |     X      |           | Name of the event                                               |
| event.countries         |            |           | List of all participating countries                             |
| event.group             |            |           | Country code of the registrant's group                          |
| event.organizer         |            |     X     | Name of the organizer                                           |
| event.contactEmail      |            |     X     | Email address of the responsible person                         |
| event.maxParticipants   |            |     X     | Maximum number of participants                                  |
| event.freePlaces        |            |     X     | Number of free places                                           |
| event.startAt           |            |           | Start of the event as a local date-time (`YYYY-MM-DDThh:mm:ss`) |
| event.startAtDate       |            |           | Start date formatted based on user locale                       |
| event.startAtTime       |            |           | Start time formatted based on user locale                       |
| event.endAt             |            |           | End of the event as a local date-time                           |
| event.endAtDate         |            |           | End date formatted based on user locale                         |
| event.endAtTime         |            |           | End time formatted based on user locale                         |
| event.minAge            |            |           | Minimum age to participate                                      |
| event.maxAge            |            |           | Maximum age to participate                                      |
| event.location          |     X      |           | Event location                                                  |
| event.price             |            |     X     | Price in major units (e.g. `120.5`), for expressions            |
| event.priceWithCurrency |            |     X     | Price formatted with its currency for the user locale           |
| event.currency          |            |           | ISO currency code (defaults to `EUR`)                           |
| event.logo              |            |           | URL of the event logo                                           |

Example:

```text
{event.name}
```

More information about variables can be
found [here](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic).

### Functions

Functions can also be used in expression fields.
All functions return null in case of invalid input parameters. This might be evaluated internally as undefined.

| Name           | Parameter                                                       | Return         | Description                                                                                                               |
| -------------- | --------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| isMinor        | dateOfBirthQuestion: string, date: string \| Date               | boolean        | Whether the age is less than 18 at the given date (e.g. `{event.startAt}`)                                                |
| isAdult        | dateOfBirthQuestion: string, date: string \| Date               | boolean        | Whether the age is 18 or above at the given date                                                                          |
| subtractYears  | date: string, years: number                                     | string         | Subtracts years from a given date                                                                                         |
| htmlDate       | date: string                                                    | string         | Formats a date to the html date format (YYYY-MM-DD)                                                                       |
| daysBetween    | start: string \| Date, end: string \| Date, inclusive?: boolean | number         | Calendar days from start to end — nights by default (Mon → Fri is 4), both days counted with `inclusive` (Mon → Fri is 5) |
| translate \| t | value: string \| object, locale?: string, fallback?: string     | string \| null | Searches for a translation in an object                                                                                   |
| objectValues   | object: object                                                  | unknown[]      | The values of an object                                                                                                   |
| joinStrings    | strings: string[], locale?: string                              | string         | Joins strings with commas and a localized "and" (`en`, `de`, `fr`)                                                        |
| isWaitingList  | freePlaces: number \| Record<string, number>, country?: string  | boolean        | Legacy — whether the registration is placed on the waiting list. New forms compare `{event.freePlaces} <= 0` directly     |

## License

Licensed under the [GNU Affero General Public License v3.0](../LICENSE)
(AGPL-3.0-only).
