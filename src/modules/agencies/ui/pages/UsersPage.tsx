/**
 * @file UsersPage.tsx
 *
 * Página que ven los gestores para administrar los usuarios de su
 * cuenta. Reusa los mismos componentes que `AccountDetailPage` para
 * crear/editar/borrar/cambiar rol de usuarios, pero sin la sección de
 * configuración de la cuenta.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, AlertCircle, UserPlus, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import {
  userRepository,
  type UserCreatePayload,
} from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import { useAuth } from '@/modules/agencies/ui/auth/AuthContext';
import type { UserPublic } from '@/modules/agencies/domain/types';

const UsersPage: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const refresh = useCallback(() => {
    if (!user?.account_id) return;
    setLoading(true);
    setError(null);
    userRepository
      .list()
      .then(setUsers)
      .catch((err) => {
        setError(
          err instanceof ManagementApiError ? err.detail : 'No se pudo cargar.'
        );
      })
      .finally(() => setLoading(false));
  }, [user?.account_id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!user?.account_id) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>Sin cuenta asociada.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Usuarios</h1>
          <p className="text-sm text-muted-foreground">
            Administra los usuarios de tu cuenta.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <UserPlus className="mr-1.5 h-4 w-4" /> Añadir usuario
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
        </div>
      ) : (
        <Card>
          <CardContent className="space-y-2 py-3">
            {users.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Sin usuarios.
              </p>
            ) : (
              users.map((u) => (
                <UserRow key={u.id} user={u} currentUserId={user.id} onChanged={refresh} />
              ))
            )}

            {showCreate && (
              <CreateUserInline
                onClose={() => setShowCreate(false)}
                onCreated={() => {
                  setShowCreate(false);
                  refresh();
                }}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

const UserRow: React.FC<{
  user: UserPublic;
  currentUserId: string;
  onChanged(): void;
}> = ({ user, currentUserId, onChanged }) => {
  const [busy, setBusy] = useState(false);

  const isMe = user.id === currentUserId;

  const handleRole = async (newRole: 'gestor' | 'operador') => {
    setBusy(true);
    try {
      await userRepository.update(user.id, { role: newRole });
      onChanged();
    } catch (err) {
      alert(err instanceof ManagementApiError ? err.detail : 'Error al actualizar.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async () => {
    setBusy(true);
    try {
      await userRepository.update(user.id, { is_active: !user.is_active });
      onChanged();
    } catch (err) {
      alert(err instanceof ManagementApiError ? err.detail : 'Error al actualizar.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`¿Borrar al usuario ${user.email}?`)) return;
    setBusy(true);
    try {
      await userRepository.delete(user.id);
      onChanged();
    } catch (err) {
      alert(err instanceof ManagementApiError ? err.detail : 'No se pudo borrar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 py-2 border-t first:border-t-0 first:pt-0 text-sm">
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">
          {user.full_name}
          {isMe && <span className="ml-2 text-[11px] text-muted-foreground">(tú)</span>}
        </div>
        <div className="text-xs text-muted-foreground truncate">{user.email}</div>
      </div>
      <select
        value={user.role}
        onChange={(e) => handleRole(e.target.value as 'gestor' | 'operador')}
        disabled={busy || user.role === 'superadmin'}
        className="border rounded-md px-2 py-1 text-xs bg-background"
      >
        {user.role === 'superadmin' && <option value="superadmin">Superadmin</option>}
        <option value="gestor">Gestor</option>
        <option value="operador">Operador</option>
      </select>
      <span
        className={`text-[11px] rounded-full px-2 py-0.5 ${
          user.is_active
            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
            : 'bg-muted text-muted-foreground'
        }`}
      >
        {user.is_active ? 'activo' : 'inactivo'}
      </span>
      <Button
        size="sm"
        variant="ghost"
        onClick={handleToggleActive}
        disabled={busy}
      >
        {user.is_active ? 'Desactivar' : 'Activar'}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={handleDelete}
        disabled={busy}
        className="text-destructive hover:text-destructive"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
};

const CreateUserInline: React.FC<{
  onClose(): void;
  onCreated(): void;
}> = ({ onClose, onCreated }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'gestor' | 'operador'>('operador');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    const payload: UserCreatePayload = {
      email: email.trim().toLowerCase(),
      full_name: name.trim(),
      password,
      role,
    };
    try {
      await userRepository.create(payload);
      onCreated();
    } catch (e) {
      setErr(e instanceof ManagementApiError ? e.detail : 'No se pudo crear el usuario.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border rounded-md p-3 bg-muted/30 space-y-2 mt-2">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        <Input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as 'gestor' | 'operador')}
          className="border rounded-md px-2 py-1 text-sm bg-background"
        >
          <option value="operador">Operador</option>
          <option value="gestor">Gestor</option>
        </select>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          size="sm"
          onClick={submit}
          disabled={busy || !email || !name || password.length < 8}
        >
          {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
          Crear
        </Button>
      </div>
    </div>
  );
};

export default UsersPage;
