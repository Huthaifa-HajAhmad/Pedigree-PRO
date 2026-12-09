import { UserCircle, Pencil, Save, X } from "lucide-react";
import type { LocalProfile } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useProfileEditor, type ProfileEditor } from "@/pages/profiles/use-profile-editor";
import { ProfileTextField, ProfileCreated } from "@/pages/profiles/ProfileFields";
import { ProfileIdRow, SharingKeyRow } from "@/pages/profiles/ProfileKeys";

/** The profile card: name and role with inline editing, identifiers, and the delete button. */
export function ProfileCard({ profile, deleting, onDelete }: {
  profile: LocalProfile;
  deleting: boolean;
  onDelete: () => void;
}) {
  const editor = useProfileEditor(profile);
  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden max-w-2xl">
      <ProfileCardHeader profile={profile} editor={editor} />

      <div className="px-6 py-5 space-y-5">
        <ProfileTextField
          id="profile-display-name"
          label="Display Name"
          editing={editor.editing}
          value={editor.draftName}
          onChange={editor.setDraftName}
          placeholder="Dr. Sarah Chen"
          text={profile.display_name}
        />
        <ProfileTextField
          id="profile-role"
          label="Role"
          editing={editor.editing}
          value={editor.draftRole}
          onChange={editor.setDraftRole}
          placeholder="Clinical Geneticist"
          text={profile.role_label}
        />
        <ProfileIdRow id={profile.id} />
        <SharingKeyRow publicKey={profile.public_key} />
        <ProfileCreated createdAt={profile.created_at} />
      </div>

      <DangerZone deleting={deleting} onDelete={onDelete} />
    </div>
  );
}

function DangerZone({ deleting, onDelete }: { deleting: boolean; onDelete: () => void }) {
  return (
    <div className="border-t border-border px-6 py-5 bg-destructive/5 dark:bg-destructive/10">
      <h3 className="text-xs font-bold text-destructive uppercase tracking-wider mb-1">
        Danger Zone
      </h3>
      <p className="text-xs text-muted-foreground mb-4">
        Permanently delete this profile and its associated encryption keys. You will lose access to all pedigrees encrypted with this profile.
      </p>
      <Button
        variant="destructive"
        size="sm"
        onClick={onDelete}
        disabled={deleting}
        className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-bold"
      >
        Delete Profile
      </Button>
    </div>
  );
}

function ProfileCardHeader({ profile, editor }: { profile: LocalProfile; editor: ProfileEditor }) {
  return (
    <div className="px-6 py-4 border-b border-border flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
          <UserCircle className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{profile.display_name}</h2>
          <p className="text-xs text-muted-foreground">{profile.role_label}</p>
        </div>
      </div>
      {!editor.editing ? (
        <button
          type="button"
          onClick={editor.startEditing}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded hover:bg-muted"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit
        </button>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={editor.save}
            disabled={editor.saving}
            className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors px-2 py-1 rounded hover:bg-primary/10"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={editor.cancel}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded hover:bg-muted"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
