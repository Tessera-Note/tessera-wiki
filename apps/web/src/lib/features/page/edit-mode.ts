export type EditModeGate = {
  decide(pageId: string, canEdit: boolean, preference: string | null | undefined): boolean | null;
};

export function editModeGate(): EditModeGate {
  let appliedFor: string | null = null;

  return {
    decide(pageId, canEdit, preference) {
      if (appliedFor === pageId) return null;
      appliedFor = pageId;
      return canEdit && preference === 'edit';
    }
  };
}
