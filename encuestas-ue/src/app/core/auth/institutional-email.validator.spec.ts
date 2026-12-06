import { FormControl } from '@angular/forms';
import { institutionalEmailValidator, isInstitutionalEmail } from './institutional-email.validator';

describe('institutionalEmailValidator', () => {
  it('permite correos @uniempresarial.edu.co sin importar mayusculas', () => {
    expect(isInstitutionalEmail('estudiante@uniempresarial.edu.co')).toBe(true);
    expect(isInstitutionalEmail('Estudiante@Uniempresarial.edu.co')).toBe(true);
    expect(institutionalEmailValidator(new FormControl('admin@UNIEMPRESARIAL.EDU.CO'))).toBeNull();
  });

  it('rechaza dominios externos o suplantados', () => {
    expect(isInstitutionalEmail('usuario@gmail.com')).toBe(false);
    expect(isInstitutionalEmail('usuario@fakeuniempresarial.edu.co')).toBe(false);
    expect(isInstitutionalEmail('usuario@sub.uniempresarial.edu.co')).toBe(false);
    expect(institutionalEmailValidator(new FormControl('usuario@gmail.com'))).toEqual({
      dominioNoPermitido: true,
    });
  });
});
