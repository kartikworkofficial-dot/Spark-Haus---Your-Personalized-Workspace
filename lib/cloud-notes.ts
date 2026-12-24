import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { NOTE_LIMITS, type Note, type NoteTargetType } from './types';

interface CloudNotePayload {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  targetType: NoteTargetType;
  activityId?: string;
  projectId?: string;
  resourceId?: string;
  clientUpdatedAt: string;
  createdAt: ReturnType<typeof serverTimestamp>;
  updatedAt: ReturnType<typeof serverTimestamp>;
}

const VALID_TARGET_TYPES: NoteTargetType[] = [
  'workspace',
  'activity',
  'course',
  'project',
  'resource',
];

function sanitizeId(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().slice(0, NOTE_LIMITS.ID_MAX_LENGTH);
  if (!trimmed || !NOTE_LIMITS.ID_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

function buildSanitizedNoteFields(note: Note, uid: string) {
  const safeId = sanitizeId(note.id);
  const safeUid = sanitizeId(uid);
  if (!safeId || !safeUid) {
    throw new Error('Invalid note or user identifier for cloud sync.');
  }

  const trimmedTitle = note.title.trim().slice(0, NOTE_LIMITS.TITLE_MAX_LENGTH) || 'Untitled Note';
  const trimmedContent = note.content.slice(0, NOTE_LIMITS.CONTENT_MAX_LENGTH);
  const targetType: NoteTargetType = VALID_TARGET_TYPES.includes(note.targetType)
    ? note.targetType
    : 'workspace';

  const activityId = sanitizeId(note.activityId);
  const projectId = sanitizeId(note.projectId);
  const resourceId = sanitizeId(note.resourceId);

  return {
    id: safeId,
    ownerId: safeUid,
    title: trimmedTitle,
    content: trimmedContent,
    targetType,
    ...(activityId ? { activityId } : {}),
    ...(projectId ? { projectId } : {}),
    ...(resourceId ? { resourceId } : {}),
    clientUpdatedAt: (note.updatedAt || new Date().toISOString()).slice(0, 64),
  };
}

export async function pushNoteToCloud(note: Note, uid: string): Promise<void> {
  const sanitized = buildSanitizedNoteFields(note, uid);
  const path = `users/${sanitized.ownerId}/notes/${sanitized.id}`;
  const noteRef = doc(db, 'users', sanitized.ownerId, 'notes', sanitized.id);

  try {
    const existingSnap = await getDoc(noteRef);
    if (existingSnap.exists()) {
      await updateDoc(noteRef, {
        title: sanitized.title,
        content: sanitized.content,
        targetType: sanitized.targetType,
        activityId: sanitized.activityId ?? '',
        projectId: sanitized.projectId ?? '',
        resourceId: sanitized.resourceId ?? '',
        clientUpdatedAt: sanitized.clientUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      const createPayload: CloudNotePayload = {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(noteRef, createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNoteFromCloud(noteId: string, uid: string): Promise<void> {
  const safeNoteId = sanitizeId(noteId);
  const safeUid = sanitizeId(uid);
  if (!safeNoteId || !safeUid) return;

  const path = `users/${safeUid}/notes/${safeNoteId}`;
  const noteRef = doc(db, 'users', safeUid, 'notes', safeNoteId);
  try {
    await deleteDoc(noteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToCloudNotes(
  uid: string,
  onNotesReceived: (notes: Note[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const safeUid = sanitizeId(uid);
  if (!safeUid) {
    onError(new Error('Invalid user ID for cloud notes subscription.'));
    return () => {};
  }

  const path = `users/${safeUid}/notes`;
  const q = query(collection(db, 'users', safeUid, 'notes'), where('ownerId', '==', safeUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const remoteNotes: Note[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const updatedAt =
          typeof data.clientUpdatedAt === 'string' && data.clientUpdatedAt
            ? data.clientUpdatedAt
            : new Date().toISOString();
        remoteNotes.push({
          id: docSnap.id,
          title: typeof data.title === 'string' ? data.title : 'Untitled Note',
          content: typeof data.content === 'string' ? data.content : '',
          targetType: VALID_TARGET_TYPES.includes(data.targetType)
            ? data.targetType
            : 'workspace',
          activityId:
            typeof data.activityId === 'string' && data.activityId ? data.activityId : undefined,
          projectId:
            typeof data.projectId === 'string' && data.projectId ? data.projectId : undefined,
          resourceId:
            typeof data.resourceId === 'string' && data.resourceId ? data.resourceId : undefined,
          cloudSynced: true,
          lastSyncedAt: new Date().toISOString(),
          createdAt: updatedAt,
          updatedAt,
        });
      });
      onNotesReceived(remoteNotes);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
