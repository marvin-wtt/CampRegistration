import type { PresetMessageTemplates } from '../types.js';

const seminarMessageTemplates: PresetMessageTemplates = {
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
           <p>Thank you for registering for the seminar <strong>{{ event.name }}</strong>. We have received your registration.</p>
           <p>We will review your registration and get back to you soon with further information.</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Seminar Team</p>`,

      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>vielen Dank für deine Anmeldung zum Seminar <strong>{{ event.name }}</strong>. Wir haben deine Anmeldung erhalten.</p>
           <p>Wir prüfen deine Anmeldung und melden uns in Kürze mit weiteren Informationen bei dir.</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Seminarteam</p>`,

      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>merci pour ton inscription au séminaire <strong>{{ event.name }}</strong>. Nous avons bien reçu ton inscription.</p>
           <p>Nous allons examiner ton inscription et te recontacterons prochainement avec plus d'informations.</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du séminaire</p>`,

      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>dziękujemy za zgłoszenie na seminarium <strong>{{ event.name }}</strong>. Otrzymaliśmy Twoje zgłoszenie.</p>
           <p>Obecnie je sprawdzamy i wkrótce odezwiemy się z dodatkowymi informacjami.</p>
           <p>W razie pytań możesz po prostu odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół seminarium</p>`,

      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>děkujeme za registraci na seminář <strong>{{ event.name }}</strong>. Tvou registraci jsme obdrželi.</p>
           <p>Registraci nyní kontrolujeme a brzy se ti ozveme s dalšími informacemi.</p>
           <p>Pokud máš jakékoli dotazy, neváhej odpovědět na tento e-mail.</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
    },
  },
  registration_confirmed: {
    subject: {
      en: 'Registration Confirmed – {{ event.name }}',
      de: 'Anmeldung bestätigt – {{ event.name }}',
      fr: 'Inscription confirmée – {{ event.name }}',
      pl: 'Zgłoszenie potwierdzone – {{ event.name }}',
      cs: 'Registrace potvrzena – {{ event.name }}',
    },
    body: {
      en: `<p>Hi {{ registration.computedData.firstName }},</p>
           <p>Your registration for the seminar <strong>{{ event.name }}</strong> has been confirmed. We look forward to welcoming you!</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Seminar Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldung zum Seminar <strong>{{ event.name }}</strong> wurde bestätigt. Wir freuen uns darauf, dich begrüßen zu dürfen!</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Seminarteam</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>ton inscription au séminaire <strong>{{ event.name }}</strong> a été confirmée. Nous avons hâte de t'accueillir !</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du séminaire</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje zgłoszenie na seminarium <strong>{{ event.name }}</strong> zostało potwierdzone. Cieszymy się, że będziesz z nami!</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół seminarium</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvoje registrace na seminář <strong>{{ event.name }}</strong> byla potvrzena. Těšíme se na tebe!</p>
           <p>Pokud máš dotazy, jednoduše odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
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
           <p>Your registration for the seminar <strong>{{ event.name }}</strong> has been placed on the waitlist because all available spots are currently taken. We'll let you know as soon as a spot becomes available.</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Seminar Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldung zum Seminar <strong>{{ event.name }}</strong> wurde auf die Warteliste gesetzt, da derzeit alle Plätze vergeben sind. Wir informieren dich, sobald ein Platz frei wird.</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Seminarteam</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>ton inscription au séminaire <strong>{{ event.name }}</strong> a été placée sur la liste d'attente, car toutes les places sont actuellement occupées. Nous te préviendrons dès qu'une place se libère.</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du séminaire</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje zgłoszenie na seminarium <strong>{{ event.name }}</strong> zostało umieszczone na liście oczekujących, ponieważ wszystkie miejsca są obecnie zajęte. Damy Ci znać, gdy tylko zwolni się miejsce.</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół seminarium</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvoje registrace na seminář <strong>{{ event.name }}</strong> byla zařazena na čekací listinu, protože jsou momentálně všechna místa obsazena. Dáme ti vědět, jakmile se uvolní místo.</p>
           <p>Pokud máš dotazy, neváhej odpovědět na tento e-mail.</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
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
           <p>Great news! A spot has opened up and your registration for the seminar <strong>{{ event.name }}</strong> has now been confirmed. We look forward to welcoming you!</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Seminar Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>gute Nachrichten! Ein Platz ist frei geworden und deine Anmeldung zum Seminar <strong>{{ event.name }}</strong> wurde nun bestätigt. Wir freuen uns darauf, dich begrüßen zu dürfen!</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Seminarteam</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>excellente nouvelle ! Une place s'est libérée et ton inscription au séminaire <strong>{{ event.name }}</strong> est maintenant confirmée. Nous avons hâte de t'accueillir !</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du séminaire</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>dobre wieści! Zwolniło się miejsce i Twoje zgłoszenie na seminarium <strong>{{ event.name }}</strong> zostało potwierdzone. Cieszymy się, że będziesz z nami!</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół seminarium</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>skvělé zprávy! Uvolnilo se místo a tvoje registrace na seminář <strong>{{ event.name }}</strong> byla potvrzena. Těšíme se na tebe!</p>
           <p>Pokud máš dotazy, odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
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
           <p>Your registration details for the seminar <strong>{{ event.name }}</strong> have been updated. Please review the changes and let us know if everything is correct.</p>
           <p>{{ registration.changes }}</p>
           <p>If you have any questions, feel free to reply to this email.</p>
           <p>Best regards,<br>Your Seminar Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldedaten für das Seminar <strong>{{ event.name }}</strong> wurden aktualisiert. Bitte prüfe die Änderungen und gib uns Bescheid, ob alles passt.</p>
           <p>{{ registration.changes }}</p>
           <p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Seminarteam</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>les détails de ton inscription au séminaire <strong>{{ event.name }}</strong> ont été mis à jour. Merci de vérifier les modifications et de nous dire si tout est en ordre.</p>
           <p>{{ registration.changes }}</p>
           <p>Si tu as des questions, n'hésite pas à répondre directement à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du séminaire</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje dane rejestracyjne na seminarium <strong>{{ event.name }}</strong> zostały zaktualizowane. Sprawdź proszę zmiany i daj nam znać, czy wszystko się zgadza.</p>
           <p>{{ registration.changes }}</p>
           <p>W razie pytań możesz odpowiedzieć na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół seminarium</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvá registrační data pro seminář <strong>{{ event.name }}</strong> byla aktualizována. Zkontroluj prosím změny a dej nám vědět, zda je vše v pořádku.</p>
           <p>{{ registration.changes }}</p>
           <p>Pokud máš dotazy, odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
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
           <p>Your registration for the seminar <strong>{{ event.name }}</strong> has been canceled. If you believe this is a mistake or have any questions, please reply to this email.</p>
           <p>Best regards,<br>Your Seminar Team</p>`,
      de: `<p>Hallo {{ registration.computedData.firstName }},</p>
           <p>deine Anmeldung zum Seminar <strong>{{ event.name }}</strong> wurde storniert. Falls du denkst, dass dies ein Fehler ist oder du Fragen hast, antworte bitte auf diese E-Mail.</p>
           <p>Herzliche Grüße<br>Dein Seminarteam</p>`,
      fr: `<p>Salut {{ registration.computedData.firstName }},</p>
           <p>ton inscription au séminaire <strong>{{ event.name }}</strong> a été annulée. Si tu penses qu'il s'agit d'une erreur ou si tu as des questions, réponds à cet e-mail.</p>
           <p>Bien à toi,<br>Ton équipe du séminaire</p>`,
      pl: `<p>Cześć {{ registration.computedData.firstName }},</p>
           <p>Twoje zgłoszenie na seminarium <strong>{{ event.name }}</strong> zostało anulowane. Jeśli uważasz, że to pomyłka lub masz pytania, odpowiedz na tego maila.</p>
           <p>Serdecznie pozdrawiamy,<br>Zespół seminarium</p>`,
      cs: `<p>Ahoj {{ registration.computedData.firstName }},</p>
           <p>tvoje registrace na seminář <strong>{{ event.name }}</strong> byla zrušena. Pokud si myslíš, že jde o omyl, nebo máš dotazy, odpověz na tento e-mail.</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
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
      en: `<p>Dear {{ registration.computedData.firstName }} {{ registration.computedData.lastName }},</p>
           <p>We have received your payment of <strong>{{ payment.amountWithCurrency }}</strong> on {{ payment.paidOn }} for the seminar <strong>{{ event.name }}</strong>. Thank you very much.</p>
           <p>{{#if payment.outstanding}}<strong>{{ payment.outstandingWithCurrency }}</strong> is still outstanding. Please quote the reference <strong>{{ registration.reference }}</strong> with your transfer.{{else}}Your registration is now paid in full.{{/if}}</p>
           <p>Kind regards,<br>The Seminar Team</p>`,
      de: `<p>Guten Tag {{ registration.computedData.firstName }} {{ registration.computedData.lastName }},</p>
           <p>wir haben Ihre Zahlung über <strong>{{ payment.amountWithCurrency }}</strong> am {{ payment.paidOn }} für das Seminar <strong>{{ event.name }}</strong> erhalten. Vielen Dank.</p>
           <p>{{#if payment.outstanding}}Noch offen sind <strong>{{ payment.outstandingWithCurrency }}</strong>. Bitte geben Sie bei der Überweisung den Verwendungszweck <strong>{{ registration.reference }}</strong> an.{{else}}Ihre Anmeldung ist damit vollständig bezahlt.{{/if}}</p>
           <p>Mit freundlichen Grüßen<br>Ihr Seminarteam</p>`,
      fr: `<p>Bonjour {{ registration.computedData.firstName }} {{ registration.computedData.lastName }},</p>
           <p>Nous avons bien reçu votre paiement de <strong>{{ payment.amountWithCurrency }}</strong> le {{ payment.paidOn }} pour le séminaire <strong>{{ event.name }}</strong>. Nous vous en remercions.</p>
           <p>{{#if payment.outstanding}}Il reste <strong>{{ payment.outstandingWithCurrency }}</strong> à régler. Merci d'indiquer la référence <strong>{{ registration.reference }}</strong> lors de votre virement.{{else}}Votre inscription est désormais entièrement réglée.{{/if}}</p>
           <p>Cordialement,<br>L'équipe du séminaire</p>`,
      pl: `<p>Dzień dobry,</p>
           <p>otrzymaliśmy Państwa płatność w wysokości <strong>{{ payment.amountWithCurrency }}</strong> z dnia {{ payment.paidOn }} za seminarium <strong>{{ event.name }}</strong>. Dziękujemy.</p>
           <p>{{#if payment.outstanding}}Do zapłaty pozostało jeszcze <strong>{{ payment.outstandingWithCurrency }}</strong>. Prosimy podać w tytule przelewu <strong>{{ registration.reference }}</strong>.{{else}}Zgłoszenie jest teraz w pełni opłacone.{{/if}}</p>
           <p>Z poważaniem,<br>Zespół seminarium</p>`,
      cs: `<p>Dobrý den,</p>
           <p>obdrželi jsme Vaši platbu ve výši <strong>{{ payment.amountWithCurrency }}</strong> ze dne {{ payment.paidOn }} za seminář <strong>{{ event.name }}</strong>. Děkujeme.</p>
           <p>{{#if payment.outstanding}}Zbývá ještě zaplatit <strong>{{ payment.outstandingWithCurrency }}</strong>. Při převodu prosím uveďte referenci <strong>{{ registration.reference }}</strong>.{{else}}Vaše registrace je nyní plně zaplacena.{{/if}}</p>
           <p>S pozdravem,<br>Tým semináře</p>`,
    },
  },
};

export default seminarMessageTemplates;
