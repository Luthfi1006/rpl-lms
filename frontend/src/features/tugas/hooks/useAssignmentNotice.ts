import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useKelasToast } from '../../kelas/hooks/useKelasToast';

export function useAssignmentNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useKelasToast();

  useEffect(() => {
    const state = location.state as { assignmentNotice?: unknown } | null;
    if (typeof state?.assignmentNotice !== 'string') return;

    toast.notifySuccess(state.assignmentNotice);
    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: null,
    });
  }, [location.hash, location.pathname, location.search, location.state, navigate, toast.notifySuccess]);

  return toast;
}
