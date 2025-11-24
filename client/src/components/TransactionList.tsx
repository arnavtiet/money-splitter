import { Transaction, User } from '@/types';
import { Calendar, IndianRupee } from 'lucide-react';

interface TransactionListProps {
  transactions: Transaction[];
  currentUser?: User | null;
}

const TransactionList = ({ transactions, currentUser }: TransactionListProps) => {
  if (transactions.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <IndianRupee className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>No transactions yet. Add your first expense to get started!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {transactions.map((transaction) => (
        <div
          key={transaction._id}
          className="p-4 border rounded-lg hover:shadow-md transition-shadow bg-card"
        >
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <h3 className="font-semibold text-lg">{transaction.description}</h3>
              <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                <Calendar className="w-3 h-3" />
                <span>{new Date(transaction.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-primary">
                ₹{transaction.amount.toFixed(2)}
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between text-sm pt-3 border-t">
            <div>
              <span className="text-muted-foreground">Paid by: </span>
              <span className="font-medium">{transaction.paidBy.name}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Split: </span>
              <span className="font-medium">
                {transaction.participants.length} {transaction.participants.length === 1 ? 'person' : 'people'}
              </span>
            </div>
          </div>
          
          <div className="mt-2 text-xs text-muted-foreground">
            {transaction.participants.map(p => p.name).join(', ')}
          </div>
        </div>
      ))}
    </div>
  );
};

export default TransactionList;
