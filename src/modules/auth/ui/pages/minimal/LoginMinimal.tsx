import React from 'react';
import LayoutMinimal from '../../layouts/LayoutMinimal';
import FormHeader from '../../../../../shared/ui/components/forms/layout/FormHeader';
import LoginForm from '../../components/forms/LoginForm';

const LoginMinimal: React.FC = () => {
  return (
    <LayoutMinimal
      header={
        <FormHeader
          title="Acceso a Inmolender"
          subtitle="Introduce tus credenciales para continuar."
        />
      }
      footer={
        <span className="text-xs text-muted-foreground">
          Si no tienes una cuenta, contacta con tu gestor.
        </span>
      }
    >
      <LoginForm />
    </LayoutMinimal>
  );
};

export default LoginMinimal;
