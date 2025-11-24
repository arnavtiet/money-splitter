import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { DollarSign, Users, Calculator, Zap } from 'lucide-react';

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-secondary/10">
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-primary to-accent mb-6">
          <DollarSign className="w-10 h-10 text-white" />
        </div>
        
        <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          SplitEasy
        </h1>
        
        <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Split expenses with friends, simplified. Track who paid what, calculate balances automatically, and settle up effortlessly.
        </p>

        <div className="flex gap-4 justify-center flex-wrap">
          <Button
            size="lg"
            variant="hero"
            onClick={() => navigate('/auth')}
          >
            Get Started Free
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate('/auth')}
          >
            Sign In
          </Button>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">Why Choose SplitEasy?</h2>
        
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center p-6 rounded-xl bg-card border shadow-sm hover:shadow-md transition-shadow">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="w-7 h-7 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-3">Easy Collaboration</h3>
            <p className="text-muted-foreground">
              Create rooms, share codes, and invite friends instantly. Everyone stays in sync.
            </p>
          </div>

          <div className="text-center p-6 rounded-xl bg-card border shadow-sm hover:shadow-md transition-shadow">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-secondary/10 flex items-center justify-center">
              <Calculator className="w-7 h-7 text-secondary" />
            </div>
            <h3 className="text-xl font-semibold mb-3">Smart Calculations</h3>
            <p className="text-muted-foreground">
              Automatically calculate who owes whom. No more manual math or confusion.
            </p>
          </div>

          <div className="text-center p-6 rounded-xl bg-card border shadow-sm hover:shadow-md transition-shadow">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-accent/10 flex items-center justify-center">
              <Zap className="w-7 h-7 text-accent" />
            </div>
            <h3 className="text-xl font-semibold mb-3">Real-Time Updates</h3>
            <p className="text-muted-foreground">
              See changes instantly as expenses are added. Stay updated without refreshing.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="bg-gradient-to-r from-primary to-accent rounded-2xl p-12 text-center text-white">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Simplify Your Expenses?
          </h2>
          <p className="text-lg mb-8 opacity-90">
            Join thousands of users who are splitting smarter with SplitEasy
          </p>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => navigate('/auth')}
          >
            Start Splitting Now
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>© 2025 SplitEasy. Made with ❤️ for easy expense splitting.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
