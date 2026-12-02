import { User, UserProps } from './user.entity';

const base: UserProps = {
  id: 'usr-1', email: 'admin@upc.edu.pe', role: 'ADMIN', status: 'ACTIVE', cardHolderId: null,
  fullName: 'María Torres', createdAt: '2026-08-17T08:00:00', updatedAt: '2026-08-17T08:00:00',
};

describe('User', () => {
  it('verifica roles', () => {
    const teacher = new User({ ...base, role: 'TEACHER' });
    expect(teacher.hasRole('TEACHER')).toBe(true);
    expect(teacher.hasRole('ADMIN', 'STUDENT')).toBe(false);
  });

  it('conserva sus datos al serializarse para la sesión', () => {
    expect(new User(base).toProps()).toEqual(base);
  });
});
