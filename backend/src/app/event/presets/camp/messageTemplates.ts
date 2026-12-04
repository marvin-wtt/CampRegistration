import type { PresetMessageTemplates } from '../types.js';

const campMessageTemplates: PresetMessageTemplates = {
  registration_submitted: {
    subject: {
      en: 'Registration Received – {{ event.name }}',
      de: 'Anmeldung erhalten – {{ event.name }}',
      fr: 'Inscription reçue – {{ event.name }}',
      pl: 'Zgłoszenie otrzymane – {{ event.name }}',
      cs: 'Registrace přijata – {{ event.name }}',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>Thank you for registering for the camp <strong>{{ event.name }}</strong>. We have received your registration.</p>
           <p>We will review your registration and get back to you soon with further information.</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>vielen Dank für deine Anmeldung zum Camp <strong>{{ event.name }}</strong>. Wir haben deine Anmeldung erhalten.</p>
           <p>Wir prüfen deine Anmeldung und melden uns in Kürze mit weiteren Informationen bei dir.</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>merci pour ton inscription au camp <strong>{{ event.name }}</strong>. Nous avons bien reçu ton inscription.</p>
           <p>Nous allons examiner ton inscription et te recontacterons prochainement avec plus d'informations.</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>dziękujemy za zgłoszenie na obóz <strong>{{ event.name }}</strong>. Otrzymaliśmy Twoje zgłoszenie.</p>
           <p>Obecnie je sprawdzamy i wkrótce odezwiemy się z dodatkowymi informacjami.</p>
           <p>W razie pytań możesz po prostu odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>děkujeme za registraci na tábor <strong>{{ event.name }}</strong>. Tvou registraci jsme obdrželi.</p>
           <p>Registraci nyní kontrolujeme a brzy se ti ozveme s dalšími informacemi.</p>
           <p>Pokud máš jakékoli dotazy, neváhej odpovědět na tento e-mail.</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
  registration_confirmed: {
    subject: {
      en: 'Registration Confirmed – Welcome to {{ event.name }}!',
      de: 'Anmeldung bestätigt – Willkommen bei {{ event.name }}!',
      fr: 'Inscription confirmée – Bienvenue à {{ event.name }} !',
      pl: 'Zgłoszenie potwierdzone – Witamy na {{ event.name }}!',
      cs: 'Registrace potvrzena – Vítej na {{ event.name }}!',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>Your registration for the camp <strong>{{ event.name }}</strong> has been confirmed! We can't wait to welcome you and share an unforgettable time at camp together.</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldung für das Camp <strong>{{ event.name }}</strong> wurde bestätigt! Wir freuen uns sehr darauf, dich willkommen zu heißen und gemeinsam eine unvergessliche Zeit im Camp zu erleben.</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>ton inscription au camp <strong>{{ event.name }}</strong> a été confirmée ! Nous avons hâte de t'accueillir et de vivre ensemble des moments inoubliables au camp.</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje zgłoszenie na obóz <strong>{{ event.name }}</strong> zostało potwierdzone! Nie możemy się doczekać, aby Cię powitać i przeżyć razem niezapomniane chwile na obozie.</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvoje registrace na tábor <strong>{{ event.name }}</strong> byla potvrzena! Už se nemůžeme dočkat, až tě přivítáme a společně zažijeme nezapomenutelné chvíle na táboře.</p>
           <p>Pokud máš dotazy, jednoduše odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
  registration_waitlisted: {
    subject: {
      en: 'Registration Waitlisted – {{ event.name }}',
      de: 'Anmeldung auf Warteliste – {{ event.name }}',
      fr: "Inscription en liste d'attente – {{ event.name }}",
      pl: 'Zgłoszenie na liście oczekujących – {{ event.name }}',
      cs: 'Registrace na čekací listině – {{ event.name }}',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>Your registration for the camp <strong>{{ event.name }}</strong> has been placed on the waitlist because the limit for your group has been reached. We'll keep you updated and let you know as soon as a spot becomes available.</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldung für das Camp <strong>{{ event.name }}</strong> wurde auf die Warteliste gesetzt, da das Kontingent für deine Gruppe erreicht wurde. Wir halten dich auf dem Laufenden und informieren dich, sobald ein Platz frei wird.</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>ton inscription au camp <strong>{{ event.name }}</strong> a été placée sur la liste d'attente, car la limite pour ton groupe a été atteinte. Nous te tiendrons informé(e) et te contacterons dès qu'une place sera disponible.</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje zgłoszenie na obóz <strong>{{ event.name }}</strong> zostało umieszczone na liście oczekujących, ponieważ limit dla Twojej grupy został osiągnięty. Będziemy Cię informować i damy znać, gdy tylko zwolni się miejsce.</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvoje registrace na tábor <strong>{{ event.name }}</strong> byla zařazena na čekací listinu, protože byl dosažen limit pro tvou skupinu. Dáme ti vědět, jakmile se uvolní místo.</p>
           <p>Pokud máš dotazy, neváhej odpovědět na tento e-mail.</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
  registration_waitlist_accepted: {
    subject: {
      en: "Waitlist Registration Accepted – You're In for {{ event.name }}",
      de: 'Wartelistenanmeldung akzeptiert – Du bist dabei bei {{ event.name }}',
      fr: "Inscription acceptée depuis la liste d'attente – Tu participes à {{ event.name }}",
      pl: 'Zgłoszenie z listy oczekujących przyjęte – Jesteś w {{ event.name }}!',
      cs: 'Registrace z čekací listiny přijata – Jsi součástí {{ event.name }}!',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>Great news! Your waitlisted registration for the camp <strong>{{ event.name }}</strong> has now been confirmed. We're excited to have you with us and look forward to a fantastic time at camp together.</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>gute Nachrichten! Deine Anmeldung von der Warteliste für das Camp <strong>{{ event.name }}</strong> wurde nun bestätigt. Wir freuen uns sehr, dass du dabei bist, und auf eine fantastische Zeit im Camp.</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>excellente nouvelle ! Ton inscription en liste d'attente pour le camp <strong>{{ event.name }}</strong> a été confirmée. Nous sommes ravis de t'accueillir et avons hâte de passer un super moment ensemble au camp.</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>dobre wieści! Twoje zgłoszenie z listy oczekujących na obóz <strong>{{ event.name }}</strong> zostało potwierdzone. Cieszymy się, że będziesz z nami i nie możemy się doczekać wspólnej przygody!</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>skvělé zprávy! Tvoje registrace z čekací listiny na tábor <strong>{{ event.name }}</strong> byla potvrzena. Jsme rádi, že se k nám připojíš, a těšíme se na skvělý čas na táboře!</p>
           <p>Pokud máš dotazy, odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
  registration_updated: {
    subject: {
      en: 'Registration Updated – Check Your Details for {{ event.name }}',
      de: 'Anmeldung aktualisiert – Überprüfe deine Daten für {{ event.name }}',
      fr: 'Inscription mise à jour – Vérifie tes informations pour {{ event.name }}',
      pl: 'Zgłoszenie zaktualizowane – Sprawdź swoje dane dla {{ event.name }}',
      cs: 'Registrace aktualizována – Zkontroluj své údaje pro {{ event.name }}',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>Your registration details for the camp <strong>{{ event.name }}</strong> have been updated. Please review the changes and let us know if everything is correct.</p>
           <p>{{ registration.changes }}</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldedaten für das Camp <strong>{{ event.name }}</strong> wurden aktualisiert. Bitte prüfe die Änderungen und gib uns Bescheid, ob alles passt.</p>
           <p>{{ registration.changes }}</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>les détails de ton inscription au camp <strong>{{ event.name }}</strong> ont été mis à jour. Merci de vérifier les modifications et de nous dire si tout est en ordre.</p>
           <p>{{ registration.changes }}</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje dane rejestracyjne na obóz <strong>{{ event.name }}</strong> zostały zaktualizowane. Sprawdź proszę zmiany i daj nam znać, czy wszystko się zgadza.</p>
           <p>{{ registration.changes }}</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvá registrační data pro tábor <strong>{{ event.name }}</strong> byla aktualizována. Zkontroluj prosím změny a dej nám vědět, zda je vše v pořádku.</p>
           <p>{{ registration.changes }}</p>
           <p>Pokud máš dotazy, odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
  registration_canceled: {
    subject: {
      en: 'Registration Canceled – {{ event.name }}',
      de: 'Anmeldung storniert – {{ event.name }}',
      fr: 'Inscription annulée – {{ event.name }}',
      pl: 'Zgłoszenie anulowane – {{ event.name }}',
      cs: 'Registrace zrušena – {{ event.name }}',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>We're sorry to inform you that your registration for the camp <strong>{{ event.name }}</strong> has been canceled. If you believe this is a mistake or have any questions, please reply to this email.</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>wir bedauern, dir mitteilen zu müssen, dass deine Anmeldung für das Camp <strong>{{ event.name }}</strong> storniert wurde. Falls du denkst, dass dies ein Fehler ist oder du Fragen hast, antworte bitte auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>nous sommes désolés de t'informer que ton inscription au camp <strong>{{ event.name }}</strong> a été annulée. Si tu penses qu'il s'agit d'une erreur ou si tu as des questions, réponds à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>z przykrością informujemy, że Twoje zgłoszenie na obóz <strong>{{ event.name }}</strong> zostało anulowane. Jeśli uważasz, że to pomyłka lub masz pytania, odpowiedz na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>s politováním ti oznamujeme, že tvoje registrace na tábor <strong>{{ event.name }}</strong> byla zrušena. Pokud si myslíš, že jde o omyl, nebo máš dotazy, odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
  payment_received: {
    subject: {
      en: 'Payment Received – {{ event.name }}',
      de: 'Zahlung erhalten – {{ event.name }}',
      fr: 'Paiement reçu – {{ event.name }}',
      pl: 'Płatność otrzymana – {{ event.name }}',
      cs: 'Platba přijata – {{ event.name }}',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>We have received your payment of <strong>{{ payment.amountWithCurrency }}</strong> on {{ payment.paidOn }} for the camp <strong>{{ event.name }}</strong>. Thank you!</p>
           <p>{{#if payment.outstanding}}<strong>{{ payment.outstandingWithCurrency }}</strong> is still open. Please use the reference <strong>{{ registration.reference }}</strong> when you transfer it.{{else}}Your registration is now paid in full.{{/if}}</p>
           <p>Best regards,<br>Your Camp Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>wir haben deine Zahlung über <strong>{{ payment.amountWithCurrency }}</strong> am {{ payment.paidOn }} für das Camp <strong>{{ event.name }}</strong> erhalten. Vielen Dank!</p>
           <p>{{#if payment.outstanding}}Noch offen sind <strong>{{ payment.outstandingWithCurrency }}</strong>. Bitte gib bei der Überweisung den Verwendungszweck <strong>{{ registration.reference }}</strong> an.{{else}}Deine Anmeldung ist damit vollständig bezahlt.{{/if}}</p>
           <p>Herzliche Grüße<br>Dein Camp-Team</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>nous avons bien reçu ton paiement de <strong>{{ payment.amountWithCurrency }}</strong> le {{ payment.paidOn }} pour le camp <strong>{{ event.name }}</strong>. Merci !</p>
           <p>{{#if payment.outstanding}}Il reste <strong>{{ payment.outstandingWithCurrency }}</strong> à payer. Merci d'indiquer la référence <strong>{{ registration.reference }}</strong> lors de ton virement.{{else}}Ton inscription est maintenant entièrement payée.{{/if}}</p>
           <p>Bien à toi,<br>Ton équipe du camp</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>otrzymaliśmy Twoją płatność w wysokości <strong>{{ payment.amountWithCurrency }}</strong> z dnia {{ payment.paidOn }} za obóz <strong>{{ event.name }}</strong>. Dziękujemy!</p>
           <p>{{#if payment.outstanding}}Do zapłaty pozostało jeszcze <strong>{{ payment.outstandingWithCurrency }}</strong>. Podaj w tytule przelewu <strong>{{ registration.reference }}</strong>.{{else}}Twoje zgłoszenie jest teraz w pełni opłacone.{{/if}}</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół obozu</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>obdrželi jsme tvou platbu ve výši <strong>{{ payment.amountWithCurrency }}</strong> ze dne {{ payment.paidOn }} za tábor <strong>{{ event.name }}</strong>. Děkujeme!</p>
           <p>{{#if payment.outstanding}}Zbývá ještě zaplatit <strong>{{ payment.outstandingWithCurrency }}</strong>. Při převodu prosím uveď referenci <strong>{{ registration.reference }}</strong>.{{else}}Tvoje registrace je nyní plně zaplacena.{{/if}}</p>
           <p>S pozdravem,<br>Tým tábora</p>`,
    },
  },
};

export default campMessageTemplates;
