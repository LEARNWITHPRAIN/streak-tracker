import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Check, Copy, Crown, RefreshCw, Share2, Users, MessageCircle, Send } from 'lucide-react';
import { YodhaChallenge, YodhaParticipant } from '@/types/yodha';
import { buildInviteUrl, getAvatarGradient, getInitials } from '@/lib/yodhaScoring';
import { toast } from 'sonner';

interface InviteFriendDialogProps {
  isOpen: boolean;
  onClose: () => void;
  challenge: YodhaChallenge;
  participants: YodhaParticipant[];
  isCreator: boolean;
  onRegenerateCode: () => Promise<string>;
}

export const InviteFriendDialog: React.FC<InviteFriendDialogProps> = ({
  isOpen,
  onClose,
  challenge,
  participants,
  isCreator,
  onRegenerateCode,
}) => {
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const inviteUrl = buildInviteUrl(challenge.invite_code);
  const shareMessage = `Join my YODHA habit challenge "${challenge.name}" and compete on the live leaderboard! 🔥\n${inviteUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success('Invite link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy automatically. Please select and copy the link.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${challenge.name} on YODHA`,
          text: `Compete with me on "${challenge.name}"!`,
          url: inviteUrl,
        });
      } catch {
        // User cancelled share dialog
      }
    } else {
      handleCopy();
    }
  };

  const handleWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank', 'noopener,noreferrer');
  };

  const handleTelegram = () => {
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(
        `Join my YODHA challenge "${challenge.name}"! 🔥`
      )}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await onRegenerateCode();
      toast.success('New invite link generated! Previous link is now disabled.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to regenerate invite link');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl border-border/70 bg-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Invite Friends
          </DialogTitle>
          <DialogDescription>
            Anyone with this private link can sign in and join <strong>{challenge.name}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {/* Invite Link Box */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                value={inviteUrl}
                readOnly
                onFocus={(e) => e.target.select()}
                className="bg-background/80 rounded-xl font-mono text-xs h-10"
              />
              <Button
                type="button"
                onClick={handleCopy}
                className={`rounded-xl h-10 px-4 font-bold shrink-0 ${
                  copied ? 'bg-emerald-600 hover:bg-emerald-600 text-white' : 'btn-primary-glow'
                }`}
              >
                {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={handleWhatsApp}
                className="rounded-xl border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 text-xs font-semibold h-9"
              >
                <MessageCircle className="w-3.5 h-3.5 mr-1.5" />
                WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleTelegram}
                className="rounded-xl border-sky-500/40 text-sky-400 hover:bg-sky-500/10 text-xs font-semibold h-9"
              >
                <Send className="w-3.5 h-3.5 mr-1.5" />
                Telegram
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleNativeShare}
                className="rounded-xl text-xs font-semibold h-9"
              >
                <Share2 className="w-3.5 h-3.5 mr-1.5" />
                Share
              </Button>
            </div>

            {isCreator && (
              <div className="flex items-center justify-between pt-1">
                <p className="text-[11px] text-muted-foreground">
                  Invite Code: <span className="font-mono text-foreground">{challenge.invite_code}</span>
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className="h-7 text-[11px] text-muted-foreground hover:text-primary px-2"
                >
                  <RefreshCw className={`w-3 h-3 mr-1 ${regenerating ? 'animate-spin' : ''}`} />
                  Reset Link
                </Button>
              </div>
            )}
          </div>

          {/* Joined Participants */}
          <div className="space-y-2.5 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Joined Warriors ({participants.length})
              </h4>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {participants.map((p) => {
                const name = p.display_name || 'Yodha';
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/30 border border-border/40"
                  >
                    {p.avatar_url ? (
                      <img
                        src={p.avatar_url}
                        alt={name}
                        className="w-9 h-9 rounded-full object-cover border border-border/60 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-full bg-gradient-to-br ${getAvatarGradient(
                          p.user_id
                        )} flex items-center justify-center text-white text-xs font-extrabold shrink-0`}
                      >
                        {getInitials(name)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate flex items-center gap-1.5">
                        {name}
                        {p.role === 'creator' && (
                          <Badge
                            variant="outline"
                            className="text-[10px] py-0 px-1.5 bg-amber-500/15 text-amber-400 border-amber-500/30"
                          >
                            <Crown className="w-2.5 h-2.5 mr-0.5" />
                            Creator
                          </Badge>
                        )}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Joined {new Date(p.joined_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

