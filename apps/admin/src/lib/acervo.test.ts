import { describe, expect, it } from 'vitest';
import { acervoFileName, errorText, parseTags } from './acervo';

describe('parseTags', () => {
  it('normaliza, remove vazios e repetidos', () => {
    expect(parseTags('Pet, natal ,, PET,  Família ')).toEqual(['pet', 'natal', 'família']);
  });
  it('limita a 12 etiquetas de 30 caracteres', () => {
    const many = Array.from({ length: 20 }, (_, i) => 'tag' + i).join(',');
    expect(parseTags(many)).toHaveLength(12);
    expect(parseTags('x'.repeat(50))[0]).toHaveLength(30);
  });
});

describe('acervoFileName', () => {
  it('monta tema_titulo_id_tipo.webp sem acentos nem símbolos', () => {
    const name = acervoFileName({ id: 'abcdef12-0000-0000-0000-000000000000', title: 'São Miguel Arcanjo!', theme: 'Religioso' }, 'arte');
    expect(name).toBe('religioso_sao-miguel-arcanjo_abcdef12_arte.webp');
  });
  it('usa valores padrão quando faltam tema e título', () => {
    expect(acervoFileName({ id: '12345678-x', title: '', theme: '' }, 'mockup')).toBe('sem-tema_caneca_12345678_mockup.webp');
  });
});

describe('errorText', () => {
  it('traduz códigos conhecidos e tem texto padrão', () => {
    expect(errorText(new Error('acervo_item_not_found'))).toMatch(/não existe mais/);
    expect(errorText(new Error('qualquer'))).toMatch(/Tente novamente/);
  });
});
