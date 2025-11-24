import { Balance } from '@/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, TrendingUp, TrendingDown } from 'lucide-react';

interface BalanceSummaryProps {
  balances: Balance[];
}

const BalanceSummary = ({ balances }: BalanceSummaryProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Balance Summary</CardTitle>
        <CardDescription>Who owes whom</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {balances.map((balance) => (
            <div key={balance.userId} className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg bg-accent/30">
                <span className="font-medium">{balance.userName}</span>
                <span
                  className={`font-bold flex items-center gap-1 ${
                    balance.balance > 0
                      ? 'text-primary'
                      : balance.balance < 0
                      ? 'text-destructive'
                      : 'text-muted-foreground'
                  }`}
                >
                  {balance.balance > 0 ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : balance.balance < 0 ? (
                    <TrendingDown className="w-4 h-4" />
                  ) : null}
                  ₹{Math.abs(balance.balance).toFixed(2)}
                </span>
              </div>

              {balance.owes.length > 0 && (
                <div className="pl-4 space-y-1">
                  {balance.owes.map((debt, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                    >
                      <ArrowRight className="w-3 h-3" />
                      <span>
                        Owes <span className="font-medium">{debt.userName}</span>
                        <span className="font-bold text-destructive ml-1">
                          ₹{debt.amount.toFixed(2)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {balance.owedBy.length > 0 && (
                <div className="pl-4 space-y-1">
                  {balance.owedBy.map((credit, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                    >
                      <ArrowRight className="w-3 h-3" />
                      <span>
                        <span className="font-medium">{credit.userName}</span> owes them
                        <span className="font-bold text-primary ml-1">
                          ₹{credit.amount.toFixed(2)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {balances.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <p>No balance information yet</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default BalanceSummary;
