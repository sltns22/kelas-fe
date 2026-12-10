import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';

export function useClasses() {
  return useQuery({ queryKey: ['classes'], queryFn: () => unwrap(api.GET('/api/classes')) });
}

export function useSubjects() {
  return useQuery({ queryKey: ['subjects'], queryFn: () => unwrap(api.GET('/api/subjects')) });
}

export function useOwnStudents() {
  return useQuery({ queryKey: ['me-students'], queryFn: () => unwrap(api.GET('/api/me/students')) });
}

export function useClassStudents(classId: string) {
  return useQuery({
    queryKey: ['class-students', classId],
    queryFn: () => unwrap(api.GET('/api/classes/{id}/students', { params: { path: { id: classId } } })),
    enabled: classId !== '',
  });
}

export function useStudent(studentId: string) {
  return useQuery({
    queryKey: ['student', studentId],
    queryFn: () => unwrap(api.GET('/api/students/{id}', { params: { path: { id: studentId } } })),
  });
}
