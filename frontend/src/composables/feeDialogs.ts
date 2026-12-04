import { useQuasar } from 'quasar';
import type {
  Payment,
  RegistrationFee,
} from '@camp-registration/common/entities';
import RegistrationFeeDialog from '@/components/event/finances/fees/dialogs/RegistrationFeeDialog.vue';
import RecordPaymentDialog from '@/components/event/finances/fees/dialogs/RecordPaymentDialog.vue';
import RefundPaymentDialog from '@/components/event/finances/fees/dialogs/RefundPaymentDialog.vue';
import AmountDueDialog from '@/components/event/finances/fees/dialogs/AmountDueDialog.vue';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { usePermissions } from '@/composables/permissions';
import { useRouteKey } from '@/composables/routeKey';
import { hasTemplateForTrigger } from '@/utils/messageTemplates';

/** The fees view's dialogs; the details dialog opens the others on top. */
export function useFeeDialogs() {
  const quasar = useQuasar();
  const messageTemplateService = useMessageTemplateService();
  const { can } = usePermissions();
  const eventKey = useRouteKey('eventId');

  function details(fee: RegistrationFee) {
    quasar.dialog({
      component: RegistrationFeeDialog,
      componentProps: { fee },
    });
  }

  async function record(fee: RegistrationFee) {
    quasar.dialog({
      component: RecordPaymentDialog,
      componentProps: { fee, hasTemplate: await hasPaymentTemplate(fee) },
    });
  }

  // The treasurer can't read templates: unknown, so the choice is offered.
  async function hasPaymentTemplate(fee: RegistrationFee): Promise<boolean> {
    const eventId = eventKey();
    if (!fee.email) {
      return false;
    }
    if (!eventId || !can('event.message_templates.view')) {
      return true;
    }
    const templates = await messageTemplateService
      .fetchMessageTemplates(eventId)
      .catch(() => null);

    return hasTemplateForTrigger(templates, 'payment_received', fee.group);
  }

  function refund(payment: Payment, fee?: RegistrationFee) {
    quasar.dialog({
      component: RefundPaymentDialog,
      componentProps: { payment, fee },
    });
  }

  /** From the fee: its refundable payments to pick from. */
  function refundFee(fee: RegistrationFee) {
    quasar.dialog({ component: RefundPaymentDialog, componentProps: { fee } });
  }

  function amountDue(fee: RegistrationFee) {
    quasar.dialog({ component: AmountDueDialog, componentProps: { fee } });
  }

  return { details, record, refund, refundFee, amountDue };
}
