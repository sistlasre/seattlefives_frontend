import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";

const JoinDraft = () => {
  const [token, setToken] = useState("");
  const navigate = useNavigate();

  const handleJoin = () => {
    if (token.trim()) {
      navigate(`/draft/captain/${encodeURIComponent(token.trim())}`);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <Card className="w-full max-w-md bg-card border-border">
        <CardHeader>
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="w-fit mb-2">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
          <CardTitle className="text-2xl">Join a Draft</CardTitle>
          <CardDescription>Enter your invite token to join as a captain</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            aria-label="Captain invitation token"
            autoComplete="off"
            placeholder="Paste your invite token..."
            value={token}
            onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
          />
          <Button onClick={handleJoin} disabled={!token.trim()} className="w-full">
            Join Draft
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default JoinDraft;
