import type { Payout as PayoutData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';
import { ownedByRequester } from '#core/permission/ownership';
import { FileResource } from '#app/file/file.resource';
import {
  isBankAccountLocked,
  readBankAccount,
  type PayoutView,
} from '#app/payout/payout.service';
import { readStatement } from '#app/payout/payout.statement';

export class PayoutResource extends JsonResource<PayoutView, PayoutData> {
  transform(): PayoutData {
    const statement = readStatement(this.data.statement);

    return {
      id: this.data.id,
      number: this.data.number,
      label: `${this.data.finance.payoutNumberPrefix}${this.data.number.toString()}`,
      recipientUserId: this.data.recipientUserId,
      recipientName: this.data.recipientName,
      direction: this.data.direction,
      amount: this.data.amount,
      paidOn: this.data.paidOn,
      note: this.data.note,
      bankAccount: readBankAccount(this.data),
      bankAccountLocked: isBankAccountLocked(this.data),
      signature: this.data.signature,
      signedAt: this.data.signedAt?.toISOString() ?? null,
      files: FileResource.collection(this.data.files).transform(),
      statement: statement.content,
      statementExpenseIds: statement.basis.expenses.map((e) => e.id),
      statementReceiptsUpTo: statement.basis.receiptsUpTo,
      statementIncludesUnpaid: statement.basis.includesUnpaid ?? false,
      outdated: this.data.outdated,
      statementChanges: this.data.statementChanges,
      createdByUserId: this.data.createdByUserId,
      createdByName: this.data.createdBy?.name ?? null,
      owned: ownedByRequester('payout', this.data),
      createdAt: this.data.createdAt.toISOString(),
      updatedAt: this.data.updatedAt?.toISOString() ?? null,
    };
  }
}
