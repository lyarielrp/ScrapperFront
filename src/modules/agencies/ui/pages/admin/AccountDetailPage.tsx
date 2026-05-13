/**
 * @file AccountDetailPage.tsx
 *
 * Detalle de una cuenta para el superadmin: muestra datos, plan,
 * límites, lista de usuarios y deja modificar todo.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  KeyRound,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Label } from '@/shared/ui/shadcn/components/ui/label';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import {
  accountRepository,
  userRepository,
  type AccountUpdatePayload,
  type UserCreatePayload,
} from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type {
  AccountPublic,
  AccountPlan,
  AccountStatus,
  UserPublic,
} from '@/modules/agencies/domain/types';
import { ADMIN_PATHS } from '@/modules/agencies/ui/routes/adminPaths';

const PLAN_LABEL: Record<AccountPlan, string> = {
  basic: 'Básico',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

const AccountDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [account, setAccount] = useState<AccountPublic | null>(null);
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([accountRepository.getById(id), userRepository.list(id)])
      .then(([acc, us]) => {
        setAccount(acc);
        setUsers(us);
      })
      .catch((err) => {
        setError(
          err instanceof ManagementApiError
            ? err.detail
            : 'No se pudieron cargar los datos.'
        );
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
      </div>
    );
  }
  if (error || !account || !id) {
    return (
      <div className="space-y-4">
        <Link
          to={ADMIN_PATHS.DASHBOARD}
          className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver
        </Link>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error || 'Cuenta no encontrada.'}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <Link
          to={ADMIN_PATHS.DASHBOARD}
          className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver al panel
        </Link>
        <h1 className="text-2xl font-semibold">{account.name}</h1>
        <p className="text-sm text-muted-foreground">
          Plan {PLAN_LABEL[account.plan]} · {account.user_count} usuarios
        </p>
      </div>

      <AccountSettingsCard
        account={account}
        onUpdated={(a) => setAccount(a)}
      />

      <UsersCard
        accountId={id}
        users={users}
        onChanged={refresh}
        currentSuperadmin
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Card de ajustes de cuenta
// ---------------------------------------------------------------------------

const AccountSettingsCard: React.FC<{
  account: AccountPublic;
  onUpdated(a: AccountPublic): void;
}> = ({ account, onUpdated }) => {
  const [name, setName] = useState(account.name);
  const [plan, setPlan] = useState<AccountPlan>(account.plan);
  const [maxRequests, setMaxRequests] = useState<number>(account.max_requests_per_month);
  const [maxStorage, setMaxStorage] = useState<number>(account.max_storage_mb);
  const [status, setStatus] = useState<AccountStatus>(account.status);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setErrMsg(null);
    setOkMsg(null);
    const payload: AccountUpdatePayload = {
      name,
      plan,
      status,
      max_requests_per_month: maxRequests,
      max_storage_mb: maxStorage,
    };
    try {
      const updated = await accountRepository.update(account.id, payload);
      onUpdated(updated);
      setOkMsg('Cambios guardados.');
    } catch (err) {
      setErrMsg(
        err instanceof ManagementApiError ? err.detail : 'No se pudo guardar.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Configuración de la cuenta</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="acc-name">Nombre</Label>
            <Input
              id="acc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-status">Estado</Label>
            <select
              id="acc-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AccountStatus)}
              className="border rounded-md px-3 py-2 text-sm bg-background w-full"
            >
              <option value="active">Activa</option>
              <option value="suspended">Suspendida</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-plan">Plan</Label>
            <select
              id="acc-plan"
              value={plan}
              onChange={(e) => setPlan(e.target.value as AccountPlan)}
              className="border rounded-md px-3 py-2 text-sm bg-background w-full"
            >
              <option value="basic">Básico</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-req">Límite solicitudes/mes (-1 = ∞)</Label>
            <Input
              id="acc-req"
              type="number"
              value={maxRequests}
              onChange={(e) => setMaxRequests(parseInt(e.target.value, 10) || 0)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-st">Límite almacenamiento (MB)</Label>
            <Input
              id="acc-st"
              type="number"
              value={maxStorage}
              onChange={(e) => setMaxStorage(parseInt(e.target.value, 10) || 0)}
            />
          </div>
        </div>

        {okMsg && (
          <Alert>
            <AlertDescription>{okMsg}</AlertDescription>
          </Alert>
        )}
        {errMsg && (
          <Alert variant="destructive">
            <AlertDescription>{errMsg}</AlertDescription>
          </Alert>
        )}

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar cambios
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Card de usuarios de la cuenta
// ---------------------------------------------------------------------------

const UsersCard: React.FC<{
  accountId: string;
  users: UserPublic[];
  onChanged(): void;
  /** True si el caller es superadmin (puede resetear contraseñas). */
  currentSuperadmin?: boolean;
}> = ({ accountId, users, onChanged, currentSuperadmin }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [resetForUserId, setResetForUserId] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Usuarios</CardTitle>
        <Button size="sm" variant="outline" onClick={() => setShowCreate(true)}>
          <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Añadir usuario
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {users.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin usuarios.</p>
        ) : (
          users.map((u) => (
            <UserRow
              key={u.id}
              user={u}
              accountId={accountId}
              onChanged={onChanged}
              currentSuperadmin={currentSuperadmin}
              onResetPassword={() => setResetForUserId(u.id)}
            />
          ))
        )}

        {showCreate && (
          <CreateUserInline
            accountId={accountId}
            onClose={() => setShowCreate(false)}
            onCreated={() => {
              setShowCreate(false);
              onChanged();
            }}
          />
        )}

        {resetForUserId && (
          <ResetPasswordInline
            userId={resetForUserId}
            onClose={() => setResetForUserId(null)}
          />
        )}
      </CardContent>
    </Card>
  );
};

const UserRow: React.FC<{
  user: UserPublic;
  accountId: string;
  onChanged(): void;
  currentSuperadmin?: boolean;
  onResetPassword(): void;
}> = ({ user, accountId, onChanged, currentSuperadmin, onResetPassword }) => {
  const [busy, setBusy] = useState(false);

  const handleToggleActive = async () => {
    setBusy(true);
    try {
      await userRepository.update(user.id, { is_active: !user.is_active }, accountId);
      onChanged();
    } catch (err) {
      alert(err instanceof ManagementApiError ? err.detail : 'Error al actualizar.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeRole = async (newRole: 'gestor' | 'operador') => {
    setBusy(true);
    try {
      await userRepository.update(user.id, { role: newRole }, accountId);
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
      await userRepository.delete(user.id, accountId);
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
        <div className="font-medium truncate">{user.full_name}</div>
        <div className="text-xs text-muted-foreground truncate">{user.email}</div>
      </div>
      <select
        value={user.role}
        onChange={(e) => handleChangeRole(e.target.value as 'gestor' | 'operador')}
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
      <Button size="sm" variant="ghost" onClick={handleToggleActive} disabled={busy}>
        {user.is_active ? 'Desactivar' : 'Activar'}
      </Button>
      {currentSuperadmin && (
        <Button size="sm" variant="ghost" onClick={onResetPassword}>
          <KeyRound className="h-3.5 w-3.5" />
        </Button>
      )}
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
  accountId: string;
  onClose(): void;
  onCreated(): void;
}> = ({ accountId, onClose, onCreated }) => {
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
      await userRepository.create(payload, accountId);
      onCreated();
    } catch (e) {
      setErr(e instanceof ManagementApiError ? e.detail : 'No se pudo crear el usuario.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border rounded-md p-3 bg-muted/30 space-y-2">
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
        <Button size="sm" onClick={submit} disabled={busy || !email || !name || password.length < 8}>
          {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
          Crear
        </Button>
      </div>
    </div>
  );
};

const ResetPasswordInline: React.FC<{
  userId: string;
  onClose(): void;
}> = ({ userId, onClose }) => {
  const [pwd, setPwd] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await userRepository.resetPassword(userId, pwd);
      setDone(true);
      setTimeout(onClose, 1200);
    } catch (e) {
      setErr(
        e instanceof ManagementApiError ? e.detail : 'No se pudo cambiar la contraseña.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border rounded-md p-3 bg-muted/30 space-y-2">
      <p className="text-xs text-muted-foreground">
        Nueva contraseña para el usuario seleccionado:
      </p>
      <div className="flex gap-2">
        <Input
          placeholder="Mínimo 8 caracteres"
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
        />
        <Button onClick={submit} disabled={busy || pwd.length < 8 || done}>
          {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
          {done ? '¡Listo!' : 'Establecer'}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cerrar
        </Button>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
};

export default AccountDetailPage;
