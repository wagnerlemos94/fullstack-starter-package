import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import {
  perfilFormDefaultValues,
  perfilFormSchema,
  PerfilFormSchema,
} from '@/schemas/perfilSchema';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/router';
import { useApiPerfil } from '@/hooks/api';
import { IRecursoResponse } from '@/hooks/api/recurso/useApiRecurso';
import { IPermissaoResponse } from '@/hooks/api/permissao/useApiPermissao';
import { useApiRecurso, useApiPermissao } from '@/hooks/api';
import { preservarAssociacoes } from './preservarAssociacoes';

type PerfilRecursoMap = Record<string, string[]>;

export default function useFormPerfil() {
  const {
    handleSubmit,
    control,
    reset,
    setValue,
    getValues,
    register,
    formState: { errors },
  } = useForm<PerfilFormSchema>({
    resolver: zodResolver(perfilFormSchema),
    defaultValues: perfilFormDefaultValues,
    mode: 'onChange',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [listRecurso, setListRecurso] = useState<IRecursoResponse[]>([]);
  const [listPermissao, setListPermissao] = useState<IPermissaoResponse[]>([]);
  const { showToast } = useToast();
  const router = useRouter();
  const { query } = router;
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState('');
  const { getById, create, update } = useApiPerfil();
  const { list: listRecursosApi } = useApiRecurso();
  const { list: listPermissoesApi } = useApiPermissao();

  const perfilRecurso = useWatch({ control, name: 'perfilRecurso' });

  const mapToArray = (perfilMap: PerfilRecursoMap, recursos: IRecursoResponse[] = []) =>
    preservarAssociacoes(perfilMap, recursos);

  const perfilRecursoToMap = (perfilRecurso?: Array<{ recurso?: { id?: string }; permissoes?: Array<{ id?: string }> }>): PerfilRecursoMap => {
    const map: PerfilRecursoMap = {};

    (perfilRecurso || []).forEach((item) => {
      const recursoId = item.recurso?.id;
      if (!recursoId) return;

      map[recursoId] = (item.permissoes || [])
        .map((p) => p.id)
        .filter((id): id is string => !!id);
    });

    return map;
  };

  const garantirLinhasRecursos = (recursos: IRecursoResponse[]) => {
    const atuais = getValues('perfilRecurso') || [];
    const merged = preservarAssociacoes(
      Object.fromEntries(atuais.map((item) => [item.recursoId, item.permissaoIds])), recursos,
    );
    setValue('perfilRecurso', merged, { shouldDirty: false });
  };

  const buscarRecursosEPermissoes = async (): Promise<IRecursoResponse[]> => {
    try {
      const [resRecursos, resPermissoes] = await Promise.all([
        listRecursosApi({ page: 0, size: 20 }),
        listPermissoesApi({ page: 0, size: 20 }),
      ]);

      if (!resRecursos.success || !resPermissoes.success) {
        setLoadError('Não foi possível carregar recursos e permissões. Recarregue antes de salvar.');
        return [];
      }
      const recursos = resRecursos.data.content;
      const permissoes = resPermissoes.data.content;

      setListRecurso(recursos);
      setListPermissao(permissoes);

      if (recursos.length > 0) {
        garantirLinhasRecursos(recursos);
      }

      return recursos;
    } catch {
      setLoadError('Não foi possível carregar recursos e permissões. Recarregue antes de salvar.');
      showToast('Erro ao buscar recursos e permissões', 'error');
      return [];
    }
  };

  const buscar = async (id: string, recursos: IRecursoResponse[]) => {
    setLoading(true);
    try {
      const response = await getById(id);
      if (!response || !response.success || !response.data) {
        setLoadError('Não foi possível carregar o perfil. Recarregue antes de salvar.');
        showToast('Erro ao carregar os dados!', 'error');
        return;
      }

      const perfilMap = response.data.perfilRecurso || perfilRecursoToMap(response.data.perfilRecursoResponse?.map((pr) => ({
        recurso: { id: pr.recursoId },
        permissoes: pr.permissoes?.map((p) => ({ id: p.id })) || [],
      })));

      reset({
        nome: response.data.nome.toUpperCase(),
        descricao: response.data.descricao,
        ativo: !!response.data.ativo,
        perfilRecurso: mapToArray(perfilMap, recursos),
      });
    } catch {
      setLoadError('Não foi possível carregar o perfil. Recarregue antes de salvar.');
      showToast('Erro ao carregar os dados!', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!router.isReady) return;

    const carregarFormulario = async () => {
      setLoading(true);
      setLoadError('');
      const recursos = await buscarRecursosEPermissoes();
      if (query.id) {
        await buscar(String(query.id), recursos);
      }
      setLoading(false);
    };

    void carregarFormulario();
    // As funções de carga são executadas somente quando o identificador da rota muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.id, router.isReady]);

  const salvar = async (data: PerfilFormSchema) => {
    if (loading || loadError) {
      showToast(loadError || 'Aguarde o carregamento.', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        nome: data.nome,
        descricao: data.descricao,
        ativo: data.ativo,
        perfilRecurso: data.perfilRecurso.reduce<PerfilRecursoMap>((acc, item) => {
          acc[item.recursoId] = item.permissaoIds || [];
          return acc;
        }, {}),
      };

      const response = query.id
        ? await update(String(query.id), payload)
        : await create(payload);

      if (response.success) {
        await router.push('/perfil');
      }
    } catch {
      showToast('Erro ao salvar formulário. Tente novamente.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    action: {
      salvar: handleSubmit(salvar),
      register,
    },
    data: {
      errors,
      control,
      loading,
      loadError,
      isSubmitting,
      listRecurso,
      listPermissao,
      perfilRecurso,
    },
  };
}
