CREATE TABLE perfil (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nome varchar(120) NOT NULL,
    chave varchar(120) UNIQUE NOT NULL,
    descricao varchar(255) NOT NULL,
    ativo boolean NOT NULL
);

CREATE TABLE usuario (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cpf varchar(11) UNIQUE NOT NULL,
    nome varchar(150) NOT NULL,
    senha varchar(255) NOT NULL,
    perfil_id uuid NOT NULL REFERENCES perfil(id),
    ativo boolean NOT NULL
);
CREATE INDEX usuario_perfil_idx ON usuario(perfil_id);

CREATE TABLE recurso (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nome varchar(100) NOT NULL,
    chave varchar(100) UNIQUE NOT NULL,
    descricao varchar(255) NOT NULL,
    ativo boolean NOT NULL DEFAULT true
);

CREATE TABLE permissao (LIKE recurso INCLUDING ALL);

CREATE TABLE perfil_recurso (
    perfil_id uuid REFERENCES perfil(id) ON DELETE CASCADE,
    recurso_id uuid REFERENCES recurso(id),
    permissao_id uuid REFERENCES permissao(id),
    PRIMARY KEY (perfil_id, recurso_id, permissao_id)
);

INSERT INTO perfil (nome, chave, descricao, ativo)
VALUES ('ADMIN', 'ADMIN', 'Perfil de administrador do sistema', true);

INSERT INTO recurso (nome, chave, descricao) VALUES
    ('Usuários', 'USUARIO', 'Gerenciamento de usuários'),
    ('Perfis', 'PERFIL', 'Gerenciamento de perfis'),
    ('Recursos', 'RECURSO', 'Catálogo de recursos'),
    ('Permissões', 'PERMISSOES', 'Catálogo de permissões'),
    ('Dashboard', 'DASHBOARD', 'Resumo de usuários e perfis');

INSERT INTO permissao (nome, chave, descricao) VALUES
    ('Visualizar', 'VIEW', 'Permite visualizar registros'),
    ('Criar', 'CREATE', 'Permite criar registros'),
    ('Atualizar', 'UPDATE', 'Permite atualizar registros'),
    ('Excluir', 'DELETE', 'Permite excluir registros');

INSERT INTO perfil_recurso
SELECT perfil.id, recurso.id, permissao.id
FROM perfil CROSS JOIN recurso CROSS JOIN permissao
WHERE perfil.chave = 'ADMIN'
  AND (recurso.chave IN ('USUARIO', 'PERFIL') OR permissao.chave = 'VIEW');
